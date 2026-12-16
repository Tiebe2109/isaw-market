import crypto from 'node:crypto';
import { db } from './db.ts';

export type TelegramRecipientRole = 'customer' | 'admin' | 'seller' | 'agent' | 'test';
export type TelegramLogStatus = 'sent' | 'logged_only' | 'failed';

export interface TelegramRoutingConfig {
  telegram_enabled: boolean;
  telegram_admin_chat_id: string;
  telegram_notify_admin_orders: boolean;
  telegram_notify_buyer_updates: boolean;
  telegram_notify_seller_updates: boolean;
  bot_configured: boolean;
  bot_username: string | null;
}

export interface TelegramLogRecord {
  id: number;
  chat_id: string;
  recipient_role: TelegramRecipientRole;
  user_id: number | null;
  order_id: number | null;
  event_type: string;
  message: string;
  status: TelegramLogStatus;
  error_message: string | null;
  created_at: string;
}

export interface TelegramBotCallbacks {
  onVerifyOrderPayment?: (
    orderId: number,
    adminUser: { id: number; name: string; role: 'admin' }
  ) => { ok: boolean; message: string };
}

let cachedBotUsername: string | null = null;
let lastBotInfoFetchMs = 0;

export function getTelegramBotToken(): string {
  return (process.env.TELEGRAM_BOT_TOKEN || '').trim();
}

export async function resolveBotUsername(): Promise<string | null> {
  const envName = (process.env.TELEGRAM_BOT_USERNAME || '').trim().replace(/^@/, '');
  if (envName) {
    cachedBotUsername = envName;
    return envName;
  }
  const token = getTelegramBotToken();
  if (!token) return null;

  const now = Date.now();
  if (cachedBotUsername && now - lastBotInfoFetchMs < 5 * 60_000) {
    return cachedBotUsername;
  }
  try {
    const res = await fetch(`https://api.telegram.org/bot${token}/getMe`, {
      signal: AbortSignal.timeout(5000),
    });
    const data = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      result?: { username?: string };
    };
    if (res.ok && data.ok && data.result?.username) {
      cachedBotUsername = data.result.username;
      lastBotInfoFetchMs = now;
    }
  } catch {
    // Ignore transient network failures
  }
  return cachedBotUsername;
}

export function getTelegramConfig(): TelegramRoutingConfig {
  const rows = db
    .prepare(
      `SELECT key, value FROM platform_settings
       WHERE key IN (
         'telegram_enabled',
         'telegram_admin_chat_id',
         'telegram_notify_admin_orders',
         'telegram_notify_buyer_updates',
         'telegram_notify_seller_updates'
       )`
    )
    .all() as Array<{ key: string; value: string }>;

  const map = new Map(rows.map((r) => [r.key, r.value]));
  const token = getTelegramBotToken();
  const envName = (process.env.TELEGRAM_BOT_USERNAME || '').trim().replace(/^@/, '');

  return {
    telegram_enabled: (map.get('telegram_enabled') ?? '1') === '1',
    telegram_admin_chat_id: map.get('telegram_admin_chat_id') ?? '',
    telegram_notify_admin_orders: (map.get('telegram_notify_admin_orders') ?? '1') === '1',
    telegram_notify_buyer_updates: (map.get('telegram_notify_buyer_updates') ?? '1') === '1',
    telegram_notify_seller_updates: (map.get('telegram_notify_seller_updates') ?? '1') === '1',
    bot_configured: Boolean(token),
    bot_username: cachedBotUsername || (envName || null),
  };
}

export async function sendTelegramMessage(params: {
  chatId: string;
  role: TelegramRecipientRole;
  userId?: number | null;
  orderId?: number | null;
  eventType: string;
  message: string;
}): Promise<TelegramLogRecord> {
  const cleanChatId = String(params.chatId || '').trim();
  const token = getTelegramBotToken();
  let status: TelegramLogStatus = 'logged_only';
  let errorMessage: string | null = null;

  if (!token) {
    errorMessage =
      'Logged in Telegram Activity — add TELEGRAM_BOT_TOKEN in Secrets to push messages to Telegram.';
  } else if (!cleanChatId) {
    status = 'failed';
    errorMessage = 'No Telegram chat_id linked for this recipient.';
  } else {
    try {
      const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chat_id: cleanChatId,
          text: params.message.slice(0, 4000),
          disable_web_page_preview: true,
        }),
        signal: AbortSignal.timeout(8000),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        description?: string;
      };
      if (!res.ok || !data.ok) {
        status = 'failed';
        errorMessage = data.description || `HTTP ${res.status}`;
      } else {
        status = 'sent';
      }
    } catch (err) {
      status = 'failed';
      errorMessage = (err as Error).message || 'Telegram request failed';
    }
  }

  const ins = db
    .prepare(
      `INSERT INTO telegram_logs
         (chat_id, recipient_role, user_id, order_id, event_type, message, status, error_message)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      cleanChatId || 'unlinked',
      params.role,
      params.userId ?? null,
      params.orderId ?? null,
      params.eventType,
      params.message,
      status,
      errorMessage
    );

  return db
    .prepare(`SELECT * FROM telegram_logs WHERE id = ?`)
    .get(Number(ins.lastInsertRowid)) as unknown as TelegramLogRecord;
}

export async function notifyTelegramAdmins(
  eventType: string,
  message: string,
  orderId?: number | null
): Promise<void> {
  const cfg = getTelegramConfig();
  if (!cfg.telegram_enabled || !cfg.telegram_notify_admin_orders) return;

  const targets = new Map<string, number | null>();
  const rawAdminChatIds = cfg.telegram_admin_chat_id
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  for (const cid of rawAdminChatIds) {
    targets.set(cid, null);
  }

  const linkedAdmins = db
    .prepare(
      `SELECT id, telegram_chat_id FROM users
       WHERE role = 'admin' AND status = 'active' AND telegram_chat_id IS NOT NULL AND telegram_chat_id != ''`
    )
    .all() as Array<{ id: number; telegram_chat_id: string }>;

  for (const adm of linkedAdmins) {
    targets.set(adm.telegram_chat_id, adm.id);
  }

  if (targets.size === 0) return;

  await Promise.allSettled(
    Array.from(targets.entries()).map(([chatId, userId]) =>
      sendTelegramMessage({
        chatId,
        role: 'admin',
        userId,
        orderId: orderId ?? null,
        eventType,
        message,
      })
    )
  );
}

export async function notifyTelegramUser(
  userId: number | null | undefined,
  eventType: string,
  message: string,
  orderId?: number | null
): Promise<void> {
  if (!userId) return;
  const cfg = getTelegramConfig();
  if (!cfg.telegram_enabled) return;

  const user = db
    .prepare(
      `SELECT id, role, status, telegram_chat_id FROM users WHERE id = ?`
    )
    .get(userId) as
    | { id: number; role: TelegramRecipientRole; status: string; telegram_chat_id: string | null }
    | undefined;

  if (!user || user.status !== 'active' || !user.telegram_chat_id) return;
  if (user.role === 'customer' && !cfg.telegram_notify_buyer_updates) return;
  if (user.role === 'seller' && !cfg.telegram_notify_seller_updates) return;
  if (user.role === 'admin' && !cfg.telegram_notify_admin_orders) return;

  await sendTelegramMessage({
    chatId: user.telegram_chat_id,
    role: user.role,
    userId: user.id,
    orderId: orderId ?? null,
    eventType,
    message,
  });
}

export async function sendOrderPlacedTelegramAlerts(orderId: number): Promise<void> {
  const cfg = getTelegramConfig();
  if (!cfg.telegram_enabled) return;

  const order = db
    .prepare(
      `SELECT o.id, o.user_id, o.total_amount, o.payment_method, o.payment_reference,
              u.name AS buyer_name, u.telegram_chat_id AS buyer_chat_id,
              a.city, a.subcity_region
       FROM orders o
       JOIN users u ON o.user_id = u.id
       JOIN addresses a ON o.address_id = a.id
       WHERE o.id = ?`
    )
    .get(orderId) as
    | {
        id: number;
        user_id: number;
        total_amount: number;
        payment_method: string;
        payment_reference: string | null;
        buyer_name: string;
        buyer_chat_id: string | null;
        city: string;
        subcity_region: string | null;
      }
    | undefined;
  if (!order) return;

  const items = db
    .prepare(
      `SELECT oi.quantity, p.name_en, p.seller_id,
              u_seller.role AS seller_role,
              u_seller.telegram_chat_id AS seller_chat_id,
              COALESCE(s.shop_name, u_seller.name) AS seller_name
       FROM order_items oi
       JOIN products p ON oi.product_id = p.id
       JOIN users u_seller ON p.seller_id = u_seller.id
       LEFT JOIN shops s ON s.owner_user_id = p.seller_id
       WHERE oi.order_id = ?`
    )
    .all(orderId) as Array<{
      quantity: number;
      name_en: string;
      seller_id: number;
      seller_role: string;
      seller_chat_id: string | null;
      seller_name: string;
    }>;

  const totalUnits = items.reduce((acc, it) => acc + Number(it.quantity || 0), 0);
  const firstLabel = items[0]
    ? items.length > 1
      ? `${items[0].name_en} + ${items.length - 1} more`
      : items[0].name_en
    : 'items';
  const amountText = Number(order.total_amount).toLocaleString('en-US');
  const locText = order.subcity_region ? `${order.city} (${order.subcity_region})` : order.city;
  const refPart = order.payment_reference ? ` · Ref ${order.payment_reference}` : '';

  const jobs: Array<Promise<unknown>> = [];

  if (cfg.telegram_notify_admin_orders) {
    const verifyHint =
      order.payment_method === 'COD'
        ? 'COD auto-dispatched.'
        : `Reply /verify ${order.id} after confirming ${order.payment_method} receipt.`;
    jobs.push(
      notifyTelegramAdmins(
        'order_placed_admin',
        `🛒 New Order #${order.id}\nBuyer: ${order.buyer_name}\nItems: ${firstLabel} (${totalUnits} units)\nTotal: ${amountText} ETB (${order.payment_method}${refPart})\nDeliver to: ${locText}\n${verifyHint}`,
        order.id
      )
    );
  }

  if (cfg.telegram_notify_buyer_updates && order.buyer_chat_id) {
    const statusText =
      order.payment_method === 'COD'
        ? 'Confirmed for Cash on Delivery dispatch.'
        : `Your ${order.payment_method}${refPart} payment is awaiting Operations verification.`;
    jobs.push(
      sendTelegramMessage({
        chatId: order.buyer_chat_id,
        role: 'customer',
        userId: order.user_id,
        orderId: order.id,
        eventType: 'order_placed_buyer',
        message: `✅ iSaw market Order #${order.id} Received\nItems: ${firstLabel} (${totalUnits} units)\nTotal: ${amountText} ETB\n${statusText}\nUse /track ${order.id} anytime for live updates.`,
      })
    );
  }

  if (cfg.telegram_notify_seller_updates && order.payment_method === 'COD') {
    const bySeller = new Map<number, { chatId: string; count: number; shopName: string }>();
    for (const it of items) {
      if (it.seller_role === 'admin' || !it.seller_chat_id) continue;
      const prev = bySeller.get(it.seller_id);
      if (prev) prev.count += it.quantity;
      else bySeller.set(it.seller_id, { chatId: it.seller_chat_id, count: it.quantity, shopName: it.seller_name });
    }
    for (const [sellerId, info] of bySeller) {
      jobs.push(
        sendTelegramMessage({
          chatId: info.chatId,
          role: 'seller',
          userId: sellerId,
          orderId: order.id,
          eventType: 'order_ready_seller',
          message: `📦 New Order #${order.id} for ${info.shopName}\nUnits: ${info.count}\nDestination: ${locText}\nPack items and click Ready for Fleet Pickup in Seller Hub.`,
        })
      );
    }
  }

  await Promise.allSettled(jobs);
}

export async function sendOrderMilestoneTelegram(params: {
  orderId: number;
  eventType: 'payment_approved' | 'payment_rejected' | 'en_route' | 'handoff_code' | 'delivered';
  agentName?: string | null;
  productName?: string | null;
  secretCode?: string | null;
}): Promise<void> {
  const cfg = getTelegramConfig();
  if (!cfg.telegram_enabled) return;

  const order = db
    .prepare(
      `SELECT o.id, o.user_id, o.total_amount, o.payment_method,
              u.telegram_chat_id AS buyer_chat_id,
              a.city, a.subcity_region
       FROM orders o
       JOIN users u ON o.user_id = u.id
       JOIN addresses a ON o.address_id = a.id
       WHERE o.id = ?`
    )
    .get(params.orderId) as
    | {
        id: number;
        user_id: number;
        total_amount: number;
        payment_method: string;
        buyer_chat_id: string | null;
        city: string;
        subcity_region: string | null;
      }
    | undefined;
  if (!order) return;

  const amountText = Number(order.total_amount).toLocaleString('en-US');
  const jobs: Array<Promise<unknown>> = [];

  if (cfg.telegram_notify_buyer_updates && order.buyer_chat_id) {
    let buyerMsg = '';
    if (params.eventType === 'payment_approved') {
      buyerMsg = `💳 Payment Verified for Order #${order.id} (${amountText} ETB)\nHeld in iSaw market Trade Assurance Escrow and approved for dispatch.`;
    } else if (params.eventType === 'payment_rejected') {
      buyerMsg = `⚠️ Order #${order.id} Cancelled\nYour payment proof could not be verified. Open Buyer Tracker for details.`;
    } else if (params.eventType === 'en_route') {
      buyerMsg = `🚚 Order #${order.id}${params.productName ? ` (${params.productName})` : ''} is En Route!\nCourier: ${params.agentName || 'iSaw Fleet Agent'}\nOpen Buyer Tracker to Accept Delivery and get your 6-char handoff code.`;
    } else if (params.eventType === 'handoff_code' && params.secretCode) {
      buyerMsg = `🔐 Handoff Verification Code for Order #${order.id}${params.productName ? ` (${params.productName})` : ''}: ${params.secretCode}\nGive this 6-character code to your Fleet Agent only when you receive your package.`;
    } else if (params.eventType === 'delivered') {
      buyerMsg = `🎉 Order #${order.id}${params.productName ? ` (${params.productName})` : ''} Delivered & Verified!\nThank you for using iSaw market Trade Assurance.`;
    }

    if (buyerMsg) {
      jobs.push(
        sendTelegramMessage({
          chatId: order.buyer_chat_id,
          role: 'customer',
          userId: order.user_id,
          orderId: order.id,
          eventType: params.eventType,
          message: buyerMsg,
        })
      );
    }
  }

  if (params.eventType === 'payment_approved' && cfg.telegram_notify_seller_updates) {
    const sellerItems = db
      .prepare(
        `SELECT oi.quantity, p.seller_id, u_seller.role AS seller_role,
                u_seller.telegram_chat_id AS seller_chat_id,
                COALESCE(s.shop_name, u_seller.name) AS seller_name
         FROM order_items oi
         JOIN products p ON oi.product_id = p.id
         JOIN users u_seller ON p.seller_id = u_seller.id
         LEFT JOIN shops s ON s.owner_user_id = p.seller_id
         WHERE oi.order_id = ? AND u_seller.role != 'admin'`
      )
      .all(params.orderId) as Array<{
        quantity: number;
        seller_id: number;
        seller_role: string;
        seller_chat_id: string | null;
        seller_name: string;
      }>;

    const locText = order.subcity_region ? `${order.city} (${order.subcity_region})` : order.city;
    const bySeller = new Map<number, { chatId: string; count: number; shopName: string }>();
    for (const it of sellerItems) {
      if (!it.seller_chat_id) continue;
      const prev = bySeller.get(it.seller_id);
      if (prev) prev.count += it.quantity;
      else bySeller.set(it.seller_id, { chatId: it.seller_chat_id, count: it.quantity, shopName: it.seller_name });
    }
    for (const [sellerId, info] of bySeller) {
      jobs.push(
        sendTelegramMessage({
          chatId: info.chatId,
          role: 'seller',
          userId: sellerId,
          orderId: order.id,
          eventType: 'order_ready_seller',
          message: `📦 Escrow Funded for Order #${order.id} (${info.shopName})\nUnits: ${info.count} · Destination: ${locText}\nPack items and click Ready for Fleet Pickup in Seller Hub.`,
        })
      );
    }
  }

  await Promise.allSettled(jobs);
}

export async function generateTelegramLinkForUser(userId: number): Promise<{
  token: string;
  bot_configured: boolean;
  bot_username: string | null;
  deep_link: string | null;
}> {
  const token = crypto.randomBytes(12).toString('hex');
  const expiresAt = new Date(Date.now() + 30 * 60_000).toISOString();
  db.prepare(
    `UPDATE users
     SET telegram_link_token = ?, telegram_link_expires_at = ?
     WHERE id = ?`
  ).run(token, expiresAt, userId);

  const botUsername = await resolveBotUsername();
  return {
    token,
    bot_configured: Boolean(getTelegramBotToken()),
    bot_username: botUsername,
    deep_link: botUsername ? `https://t.me/${botUsername}?start=${token}` : null,
  };
}

interface TelegramUpdate {
  update_id: number;
  message?: {
    message_id: number;
    text?: string;
    chat: { id: number; type: string; username?: string };
    from?: { id: number; username?: string; first_name?: string };
  };
}

function findLinkedUserByChatId(chatId: string) {
  return db
    .prepare(
      `SELECT id, name, role, status, telegram_chat_id, telegram_username
       FROM users
       WHERE telegram_chat_id = ? AND status = 'active'
       LIMIT 1`
    )
    .get(chatId) as
    | {
        id: number;
        name: string;
        role: 'customer' | 'seller' | 'agent' | 'admin';
        status: string;
        telegram_chat_id: string;
        telegram_username: string | null;
      }
    | undefined;
}

function isConfiguredAdminChat(chatId: string): boolean {
  const cfg = getTelegramConfig();
  const configuredIds = cfg.telegram_admin_chat_id
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  return configuredIds.includes(chatId);
}

export async function processTelegramUpdate(
  update: TelegramUpdate,
  callbacks: TelegramBotCallbacks = {}
): Promise<string | null> {
  const msg = update?.message;
  if (!msg || !msg.text || !msg.chat?.id) return null;

  const chatId = String(msg.chat.id);
  const text = msg.text.trim();
  const username = msg.from?.username || msg.chat.username || null;
  const parts = text.split(/\s+/);
  const command = parts[0].toLowerCase().split('@')[0];
  const arg = parts[1]?.trim() || '';

  const reply = async (body: string, eventType = 'bot_command', orderId?: number | null) => {
    await sendTelegramMessage({
      chatId,
      role: 'test',
      eventType,
      orderId: orderId ?? null,
      message: body,
    });
    return body;
  };

  // 1. Account linking via /start <token> or /link <token>
  if ((command === '/start' || command === '/link') && arg) {
    const candidate = db
      .prepare(
        `SELECT id, name, role, telegram_link_expires_at
         FROM users
         WHERE telegram_link_token = ? AND status = 'active'
         LIMIT 1`
      )
      .get(arg) as
      | {
          id: number;
          name: string;
          role: 'customer' | 'seller' | 'agent' | 'admin';
          telegram_link_expires_at: string | null;
        }
      | undefined;

    if (!candidate) {
      return reply('❌ Invalid or expired Telegram link code. Generate a fresh link inside your iSaw market Profile.');
    }
    if (candidate.telegram_link_expires_at && new Date(candidate.telegram_link_expires_at).getTime() < Date.now()) {
      return reply('⏰ This link code expired. Please generate a new Telegram link inside iSaw market.');
    }

    db.prepare(
      `UPDATE users
       SET telegram_chat_id = ?,
           telegram_username = ?,
           telegram_link_token = NULL,
           telegram_link_expires_at = NULL
       WHERE id = ?`
    ).run(chatId, username, candidate.id);

    const roleCommands =
      candidate.role === 'admin'
        ? '\n\nAdmin Commands:\n/pending — Pending proofs, dispatch & alerts\n/verify <orderId> — Approve Telebirr/CBE payment\n/track <orderId> — Inspect any order\n/myorders — Recent orders'
        : candidate.role === 'seller'
        ? '\n\nSupplier Commands:\n/sellerorders — Orders waiting to pack & Escrow summary\n/myorders — Your placed orders\n/track <orderId> — Check order status'
        : '\n\nBuyer Commands:\n/myorders — Your orders & 6-char handoff codes\n/track <orderId> — Live tracking for an order';

    return reply(
      `✅ Linked to iSaw market!\nAccount: ${candidate.name} (${candidate.role.toUpperCase()})\nYou will now receive free instant updates here instead of repetitive SMS alerts.${roleCommands}`,
      'account_linked'
    );
  }

  const linkedUser = findLinkedUserByChatId(chatId);
  const adminAuthorized = linkedUser?.role === 'admin' || isConfiguredAdminChat(chatId);

  if (command === '/start' || command === '/help') {
    if (!linkedUser && !adminAuthorized) {
      return reply(
        `👋 Welcome to the iSaw market Bot!\nYour Telegram Chat ID is: ${chatId}\n\nTo receive free order alerts & 6-character handoff codes:\n1. Sign in to iSaw market\n2. Open Account → Profile → Link Telegram\n3. Tap the link or send /start <code> here.`
      );
    }
    const roleLabel = adminAuthorized ? 'ADMIN' : linkedUser!.role.toUpperCase();
    const lines = [
      `🤖 iSaw market Bot (${linkedUser?.name || 'Operations Admin'} · ${roleLabel})`,
      `/myorders — View recent orders & 6-char codes`,
      `/track <orderId> — Check live order progress`,
    ];
    if (linkedUser?.role === 'seller' || adminAuthorized) {
      lines.push(`/sellerorders — Orders waiting to pack & Escrow balance`);
    }
    if (adminAuthorized) {
      lines.push(`/pending — Pending proofs, unassigned items & bypass alerts`);
      lines.push(`/verify <orderId> — Approve pending Telebirr/CBE payment`);
    }
    return reply(lines.join('\n'));
  }

  if (!linkedUser && !adminAuthorized) {
    return reply(
      `🔒 Please link your iSaw market account first (Account → Profile → Connect Telegram) or ask Admin to authorize Chat ID ${chatId}.`
    );
  }

  // 2. /myorders — Buyer's own orders
  if (command === '/myorders') {
    const userId = linkedUser?.id;
    if (!userId) {
      return reply('Use /pending to check platform queues, or link your Admin account via Profile to view personal orders.');
    }
    const orders = db
      .prepare(
        `SELECT o.id, o.total_amount, o.payment_method, o.payment_status, o.status, o.created_at
         FROM orders o
         WHERE o.user_id = ?
         ORDER BY o.id DESC
         LIMIT 5`
      )
      .all(userId) as Array<{
        id: number;
        total_amount: number;
        payment_method: string;
        payment_status: string;
        status: string;
        created_at: string;
      }>;

    if (orders.length === 0) {
      return reply('You have no orders on iSaw market yet.');
    }

    const lines = orders.map((o) => {
      const codes = db
        .prepare(`SELECT secret_code, item_status FROM order_items WHERE order_id = ?`)
        .all(o.id) as Array<{ secret_code: string | null; item_status: string }>;
      const codeStr = codes.map((c) => c.secret_code).filter(Boolean).join(', ');
      return `#${o.id} · ${Number(o.total_amount).toLocaleString()} ETB (${o.payment_method}/${o.payment_status}) · ${o.status}${codeStr ? ` · Code: ${codeStr}` : ''}`;
    });
    return reply(`📦 Your Recent Orders:\n${lines.join('\n')}`);
  }

  // 3. /track <orderId>
  if (command === '/track') {
    const orderId = Number(arg.replace(/^#/, ''));
    if (!Number.isInteger(orderId) || orderId <= 0) {
      return reply('Usage: /track 12');
    }
    const order = db
      .prepare(
        `SELECT o.id, o.user_id, o.total_amount, o.payment_method, o.payment_status, o.status,
                a.city, a.subcity_region
         FROM orders o
         JOIN addresses a ON o.address_id = a.id
         WHERE o.id = ?`
      )
      .get(orderId) as
      | {
          id: number;
          user_id: number;
          total_amount: number;
          payment_method: string;
          payment_status: string;
          status: string;
          city: string;
          subcity_region: string | null;
        }
      | undefined;

    if (!order) return reply(`Order #${orderId} was not found.`);
    if (!adminAuthorized && order.user_id !== linkedUser?.id) {
      return reply('⛔ You can only track your own orders.');
    }

    const items = db
      .prepare(
        `SELECT oi.quantity, oi.item_status, oi.secret_code, p.name_en, u_ag.name AS agent_name
         FROM order_items oi
         JOIN products p ON oi.product_id = p.id
         LEFT JOIN deliveries d ON d.order_item_id = oi.id
         LEFT JOIN users u_ag ON d.agent_id = u_ag.id
         WHERE oi.order_id = ?`
      )
      .all(orderId) as Array<{
        quantity: number;
        item_status: string;
        secret_code: string | null;
        name_en: string;
        agent_name: string | null;
      }>;

    const itemLines = items.map(
      (it) =>
        `• ${it.name_en} x${it.quantity} — ${it.item_status}${it.agent_name ? ` (${it.agent_name})` : ''}${it.secret_code ? ` · Code: ${it.secret_code}` : ''}`
    );
    return reply(
      `📍 Order #${order.id} (${order.status})\nTotal: ${Number(order.total_amount).toLocaleString()} ETB · ${order.payment_method} (${order.payment_status})\nDestination: ${order.city}${order.subcity_region ? ', ' + order.subcity_region : ''}\n${itemLines.join('\n')}`,
      'bot_track',
      order.id
    );
  }

  // 4. /sellerorders (Seller or Admin)
  if (command === '/sellerorders') {
    if (!linkedUser || (linkedUser.role !== 'seller' && !adminAuthorized)) {
      return reply('⛔ Seller account required.');
    }
    const waiting = db
      .prepare(
        `SELECT oi.order_id, oi.quantity, p.name_en, a.city, a.subcity_region
         FROM order_items oi
         JOIN products p ON oi.product_id = p.id
         JOIN orders o ON oi.order_id = o.id
         JOIN addresses a ON o.address_id = a.id
         WHERE p.seller_id = ? AND oi.item_status = 'waiting_seller_shipment'
         ORDER BY oi.order_id DESC
         LIMIT 8`
      )
      .all(linkedUser.id) as Array<{
        order_id: number;
        quantity: number;
        name_en: string;
        city: string;
        subcity_region: string | null;
      }>;

    const escrowSummary = db
      .prepare(
        `SELECT
           COALESCE(SUM(CASE WHEN escrow_status = 'held' THEN net_payout_amount ELSE 0 END), 0) AS held,
           COALESCE(SUM(CASE WHEN escrow_status = 'ready_for_payout' THEN net_payout_amount ELSE 0 END), 0) AS ready
         FROM seller_payouts WHERE seller_id = ?`
      )
      .get(linkedUser.id) as { held: number; ready: number };

    const lines = waiting.length
      ? waiting.map(
          (w) =>
            `• Order #${w.order_id}: ${w.name_en} x${w.quantity} → ${w.city}${w.subcity_region ? ', ' + w.subcity_region : ''}`
        )
      : ['No orders currently waiting to pack.'];

    return reply(
      `🏪 Supplier Queue (${linkedUser.name})\nHeld in Escrow: ${Number(escrowSummary.held).toLocaleString()} ETB\nReady for Payout: ${Number(escrowSummary.ready).toLocaleString()} ETB\n\nWaiting to Pack:\n${lines.join('\n')}`
    );
  }

  // 5. Admin Commands: /pending, /verify <orderId>
  if (command === '/pending') {
    if (!adminAuthorized) return reply('⛔ Operations Admin authorization required.');

    const pendingPay = db
      .prepare(
        `SELECT id, total_amount, payment_method, payment_reference
         FROM orders
         WHERE payment_status = 'Pending Verification' AND status != 'Cancelled'
         ORDER BY id DESC LIMIT 5`
      )
      .all() as Array<{
        id: number;
        total_amount: number;
        payment_method: string;
        payment_reference: string | null;
      }>;

    const unassignedCount = (
      db
        .prepare(`SELECT COUNT(*) AS c FROM order_items WHERE item_status = 'unassigned'`)
        .get() as { c: number }
    ).c;

    const pendingCodesCount = (
      db
        .prepare(`SELECT COUNT(*) AS c FROM deliveries WHERE status = 'pending_approval'`)
        .get() as { c: number }
    ).c;

    const bypassCount = (
      db
        .prepare(`SELECT COUNT(*) AS c FROM bypass_reports WHERE status = 'open'`)
        .get() as { c: number }
    ).c;

    const payLines = pendingPay.length
      ? pendingPay.map(
          (p) =>
            `• Order #${p.id}: ${Number(p.total_amount).toLocaleString()} ETB (${p.payment_method}${p.payment_reference ? ' Ref ' + p.payment_reference : ''}) → /verify ${p.id}`
        )
      : ['None'];

    return reply(
      `🛡️ Operations Summary\nPending Payment Proofs (${pendingPay.length}):\n${payLines.join('\n')}\n\nUnassigned Dispatch: ${unassignedCount}\n6-Char Code Approvals: ${pendingCodesCount}\nOpen Anti-Bypass Alerts: ${bypassCount}`
    );
  }

  if (command === '/verify') {
    if (!adminAuthorized) return reply('⛔ Operations Admin authorization required.');
    const orderId = Number(arg.replace(/^#/, ''));
    if (!Number.isInteger(orderId) || orderId <= 0) {
      return reply('Usage: /verify 12');
    }
    if (!callbacks.onVerifyOrderPayment) {
      return reply('Verification handler is not available.');
    }

    const adminRow =
      linkedUser?.role === 'admin'
        ? { id: linkedUser.id, name: linkedUser.name, role: 'admin' as const }
        : (db
            .prepare(`SELECT id, name, role FROM users WHERE role = 'admin' AND status = 'active' ORDER BY id ASC LIMIT 1`)
            .get() as { id: number; name: string; role: 'admin' } | undefined);

    if (!adminRow) {
      return reply('No active admin account found in database.');
    }

    const outcome = callbacks.onVerifyOrderPayment(orderId, adminRow);
    return reply(outcome.ok ? `✅ ${outcome.message}` : `⚠️ ${outcome.message}`, 'bot_verify_payment', orderId);
  }

  return reply('Unknown command. Send /help to see available commands.');
}

let pollingStarted = false;

export function startTelegramPolling(callbacks: TelegramBotCallbacks): void {
  if (pollingStarted) return;
  const token = getTelegramBotToken();
  if (!token) return;

  pollingStarted = true;
  void resolveBotUsername();

  let offset = 0;

  const pollOnce = async () => {
    while (true) {
      const currentToken = getTelegramBotToken();
      if (!currentToken) {
        await new Promise((r) => setTimeout(r, 15000));
        continue;
      }
      try {
        const res = await fetch(
          `https://api.telegram.org/bot${currentToken}/getUpdates?timeout=25&offset=${offset}`,
          { signal: AbortSignal.timeout(30000) }
        );
        if (res.status === 409) {
          // Another webhook/poller is active — back off safely
          await new Promise((r) => setTimeout(r, 30000));
          continue;
        }
        const data = (await res.json().catch(() => ({}))) as {
          ok?: boolean;
          result?: TelegramUpdate[];
        };
        if (res.ok && data.ok && Array.isArray(data.result)) {
          for (const upd of data.result) {
            if (typeof upd.update_id === 'number' && upd.update_id >= offset) {
              offset = upd.update_id + 1;
            }
            await processTelegramUpdate(upd, callbacks).catch(() => {});
          }
        }
      } catch {
        await new Promise((r) => setTimeout(r, 5000));
      }
    }
  };

  void pollOnce();
}

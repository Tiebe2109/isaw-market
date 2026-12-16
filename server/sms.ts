import { db } from './db.ts';

export type SmsGatewayProvider = 'afromessage' | 'geezsms' | 'twilio' | 'outbox';
export type SmsRecipientRole = 'customer' | 'admin' | 'seller' | 'agent' | 'test';
export type SmsLogStatus = 'queued' | 'sent' | 'logged_only' | 'failed';

export interface SmsRoutingConfig {
  sms_enabled: boolean;
  sms_admin_phones: string;
  sms_notify_admin_on_order: boolean;
  sms_notify_buyer_on_order: boolean;
  sms_notify_buyer_on_status: boolean;
  sms_notify_seller_on_order: boolean;
  gateway_provider: SmsGatewayProvider;
  gateway_configured: boolean;
  gateway_label: string;
  fallback_admin_phones: string[];
}

export interface SmsLogRecord {
  id: number;
  recipient_phone: string;
  recipient_role: SmsRecipientRole;
  user_id: number | null;
  order_id: number | null;
  event_type: string;
  message: string;
  provider: string;
  status: SmsLogStatus;
  provider_message_id: string | null;
  error_message: string | null;
  created_at: string;
  sent_at: string | null;
}

export function toEthiopianE164(raw?: string | null): string | null {
  const cleaned = (raw || '').replace(/[\s()-]+/g, '').trim();
  if (!cleaned) return null;
  if (/^\+251[97]\d{8}$/.test(cleaned)) return cleaned;
  if (/^251[97]\d{8}$/.test(cleaned)) return `+${cleaned}`;
  if (/^0[97]\d{8}$/.test(cleaned)) return `+251${cleaned.slice(1)}`;
  if (/^[97]\d{8}$/.test(cleaned)) return `+251${cleaned}`;
  return null;
}

export function normalizeLocalEthiopianPhone(raw?: string | null): string | null {
  const e164 = toEthiopianE164(raw);
  if (!e164) return null;
  return `0${e164.slice(4)}`;
}

export function detectSmsGateway(): {
  provider: SmsGatewayProvider;
  configured: boolean;
  label: string;
} {
  if (process.env.AFROMESSAGE_API_KEY?.trim()) {
    return {
      provider: 'afromessage',
      configured: true,
      label: 'AfroMessage (Ethiopia)',
    };
  }
  if (process.env.GEEZSMS_TOKEN?.trim()) {
    return {
      provider: 'geezsms',
      configured: true,
      label: 'GeezSMS (Ethiopia)',
    };
  }
  if (
    process.env.TWILIO_ACCOUNT_SID?.trim() &&
    process.env.TWILIO_AUTH_TOKEN?.trim() &&
    process.env.TWILIO_FROM_NUMBER?.trim()
  ) {
    return {
      provider: 'twilio',
      configured: true,
      label: 'Twilio Programmable SMS',
    };
  }
  return {
    provider: 'outbox',
    configured: false,
    label: 'Outbox Log Only (No Gateway Key Configured)',
  };
}

export function getSmsConfig(): SmsRoutingConfig {
  const rows = db
    .prepare(
      `SELECT key, value FROM platform_settings
       WHERE key IN (
         'sms_enabled',
         'sms_admin_phones',
         'sms_notify_admin_on_order',
         'sms_notify_buyer_on_order',
         'sms_notify_buyer_on_status',
         'sms_notify_seller_on_order'
       )`
    )
    .all() as Array<{ key: string; value: string }>;

  const map = new Map(rows.map((r) => [r.key, r.value]));
  const gw = detectSmsGateway();

  const activeAdmins = db
    .prepare(`SELECT phone FROM users WHERE role = 'admin' AND status = 'active' ORDER BY id ASC`)
    .all() as Array<{ phone: string }>;
  const envAdmin = process.env.ADMIN_SMS_PHONE?.trim() || '';
  const fallbackList = Array.from(
    new Set(
      [
        ...(envAdmin ? envAdmin.split(',') : []),
        ...activeAdmins.map((a) => a.phone),
      ]
        .map((p) => normalizeLocalEthiopianPhone(p))
        .filter((p): p is string => !!p)
    )
  );

  return {
    sms_enabled: (map.get('sms_enabled') ?? '1') === '1',
    sms_admin_phones: map.get('sms_admin_phones') ?? '',
    sms_notify_admin_on_order: (map.get('sms_notify_admin_on_order') ?? '1') === '1',
    sms_notify_buyer_on_order: (map.get('sms_notify_buyer_on_order') ?? '1') === '1',
    sms_notify_buyer_on_status: (map.get('sms_notify_buyer_on_status') ?? '1') === '1',
    sms_notify_seller_on_order: (map.get('sms_notify_seller_on_order') ?? '1') === '1',
    gateway_provider: gw.provider,
    gateway_configured: gw.configured,
    gateway_label: gw.label,
    fallback_admin_phones: fallbackList,
  };
}

export function resolveAdminAlertPhones(config?: SmsRoutingConfig): Array<{ phone: string; userId: number | null }> {
  const cfg = config || getSmsConfig();
  const configuredRaw = (cfg.sms_admin_phones || '').trim();
  const rawList = configuredRaw
    ? configuredRaw.split(',').map((s) => s.trim()).filter(Boolean)
    : cfg.fallback_admin_phones;

  const admins = db
    .prepare(`SELECT id, phone FROM users WHERE role = 'admin' AND status = 'active'`)
    .all() as Array<{ id: number; phone: string }>;
  const adminByNorm = new Map<string, number>();
  for (const a of admins) {
    const norm = normalizeLocalEthiopianPhone(a.phone);
    if (norm) adminByNorm.set(norm, a.id);
  }

  const seen = new Set<string>();
  const resolved: Array<{ phone: string; userId: number | null }> = [];
  for (const raw of rawList) {
    const e164 = toEthiopianE164(raw);
    const local = normalizeLocalEthiopianPhone(raw);
    if (!e164 || !local || seen.has(e164)) continue;
    seen.add(e164);
    resolved.push({
      phone: e164,
      userId: adminByNorm.get(local) ?? admins[0]?.id ?? null,
    });
  }
  return resolved;
}

async function transmitViaGateway(
  e164Phone: string,
  message: string
): Promise<{
  provider: SmsGatewayProvider;
  status: SmsLogStatus;
  providerMessageId: string | null;
  errorMessage: string | null;
}> {
  const gw = detectSmsGateway();
  if (!gw.configured || gw.provider === 'outbox') {
    return {
      provider: 'outbox',
      status: 'logged_only',
      providerMessageId: null,
      errorMessage:
        'Logged in SMS Outbox — add AfroMessage, GeezSMS, or Twilio secrets to transmit to mobile handsets.',
    };
  }

  try {
    if (gw.provider === 'afromessage') {
      const apiKey = process.env.AFROMESSAGE_API_KEY!.trim();
      const sender = (process.env.AFROMESSAGE_SENDER_NAME || 'iSaw market').trim();
      const identifierId = (process.env.AFROMESSAGE_IDENTIFIER_ID || '').trim();
      const payload: Record<string, string> = {
        to: e164Phone,
        message,
        sender,
      };
      if (identifierId) payload.from = identifierId;

      const res = await fetch('https://api.afromessage.com/api/send', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(10000),
      });
      const data = (await res.json().catch(() => ({}))) as {
        acknowledge?: string;
        response?: { message_id?: string; message?: string };
        message?: string;
      };
      if (!res.ok || data.acknowledge === 'error') {
        return {
          provider: 'afromessage',
          status: 'failed',
          providerMessageId: null,
          errorMessage: data.response?.message || data.message || `HTTP ${res.status}`,
        };
      }
      return {
        provider: 'afromessage',
        status: 'sent',
        providerMessageId: data.response?.message_id || `afro_${Date.now()}`,
        errorMessage: null,
      };
    }

    if (gw.provider === 'geezsms') {
      const token = process.env.GEEZSMS_TOKEN!.trim();
      const shortcodeId = (process.env.GEEZSMS_SHORTCODE_ID || '').trim();
      const payload: Record<string, string> = {
        token,
        phone: e164Phone,
        msg: message,
      };
      if (shortcodeId) payload.shortcode_id = shortcodeId;

      const res = await fetch('https://api.geezsms.com/api/v1/sms/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(10000),
      });
      const data = (await res.json().catch(() => ({}))) as {
        error?: boolean;
        msg?: string;
        data?: { message_id?: string };
      };
      if (!res.ok || data.error) {
        return {
          provider: 'geezsms',
          status: 'failed',
          providerMessageId: null,
          errorMessage: data.msg || `HTTP ${res.status}`,
        };
      }
      return {
        provider: 'geezsms',
        status: 'sent',
        providerMessageId: data.data?.message_id || `geez_${Date.now()}`,
        errorMessage: null,
      };
    }

    if (gw.provider === 'twilio') {
      const sid = process.env.TWILIO_ACCOUNT_SID!.trim();
      const auth = process.env.TWILIO_AUTH_TOKEN!.trim();
      const from = process.env.TWILIO_FROM_NUMBER!.trim();
      const encodedAuth = Buffer.from(`${sid}:${auth}`).toString('base64');
      const form = new URLSearchParams({
        To: e164Phone,
        From: from,
        Body: message,
      });

      const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(sid)}/Messages.json`, {
        method: 'POST',
        headers: {
          Authorization: `Basic ${encodedAuth}`,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: form.toString(),
        signal: AbortSignal.timeout(10000),
      });
      const data = (await res.json().catch(() => ({}))) as { sid?: string; message?: string };
      if (!res.ok) {
        return {
          provider: 'twilio',
          status: 'failed',
          providerMessageId: null,
          errorMessage: data.message || `HTTP ${res.status}`,
        };
      }
      return {
        provider: 'twilio',
        status: 'sent',
        providerMessageId: data.sid || `tw_${Date.now()}`,
        errorMessage: null,
      };
    }

    return {
      provider: 'outbox',
      status: 'logged_only',
      providerMessageId: null,
      errorMessage: 'No SMS gateway configured.',
    };
  } catch (err) {
    return {
      provider: gw.provider,
      status: 'failed',
      providerMessageId: null,
      errorMessage: (err as Error).message || 'Network timeout calling SMS gateway',
    };
  }
}

export async function dispatchSms(params: {
  phone: string;
  role: SmsRecipientRole;
  userId?: number | null;
  orderId?: number | null;
  eventType: string;
  message: string;
}): Promise<SmsLogRecord> {
  const e164 = toEthiopianE164(params.phone);
  const cleanPhone = e164 || params.phone.trim();
  const cleanMessage = params.message.trim().slice(0, 480);

  const gw = detectSmsGateway();
  const insert = db
    .prepare(
      `INSERT INTO sms_logs (recipient_phone, recipient_role, user_id, order_id, event_type, message, provider, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'queued')`
    )
    .run(
      cleanPhone,
      params.role,
      params.userId ?? null,
      params.orderId ?? null,
      params.eventType,
      cleanMessage,
      gw.provider
    );
  const logId = Number(insert.lastInsertRowid);

  if (!e164) {
    db.prepare(
      `UPDATE sms_logs SET status = 'failed', error_message = ? WHERE id = ?`
    ).run('Invalid Ethiopian phone number format (expected 09..., 07..., or +251...).', logId);
    return db.prepare(`SELECT * FROM sms_logs WHERE id = ?`).get(logId) as unknown as SmsLogRecord;
  }

  const outcome = await transmitViaGateway(e164, cleanMessage);
  db.prepare(
    `UPDATE sms_logs
     SET provider = ?,
         status = ?,
         provider_message_id = ?,
         error_message = ?,
         sent_at = CASE WHEN ? IN ('sent', 'logged_only') THEN datetime('now') ELSE sent_at END
     WHERE id = ?`
  ).run(
    outcome.provider,
    outcome.status,
    outcome.providerMessageId,
    outcome.errorMessage,
    outcome.status,
    logId
  );

  return db.prepare(`SELECT * FROM sms_logs WHERE id = ?`).get(logId) as unknown as SmsLogRecord;
}

export async function retrySmsLog(logId: number): Promise<SmsLogRecord | null> {
  const existing = db.prepare(`SELECT * FROM sms_logs WHERE id = ?`).get(logId) as
    | SmsLogRecord
    | undefined;
  if (!existing) return null;

  const e164 = toEthiopianE164(existing.recipient_phone);
  if (!e164) {
    db.prepare(`UPDATE sms_logs SET status = 'failed', error_message = ? WHERE id = ?`).run(
      'Invalid Ethiopian phone number format.',
      logId
    );
    return db.prepare(`SELECT * FROM sms_logs WHERE id = ?`).get(logId) as unknown as SmsLogRecord;
  }

  const outcome = await transmitViaGateway(e164, existing.message);
  db.prepare(
    `UPDATE sms_logs
     SET provider = ?,
         status = ?,
         provider_message_id = ?,
         error_message = ?,
         sent_at = CASE WHEN ? IN ('sent', 'logged_only') THEN datetime('now') ELSE sent_at END
     WHERE id = ?`
  ).run(
    outcome.provider,
    outcome.status,
    outcome.providerMessageId,
    outcome.errorMessage,
    outcome.status,
    logId
  );

  return db.prepare(`SELECT * FROM sms_logs WHERE id = ?`).get(logId) as unknown as SmsLogRecord;
}

export async function sendOrderPlacedSmsAlerts(orderId: number): Promise<void> {
  const cfg = getSmsConfig();
  if (!cfg.sms_enabled) return;

  const order = db
    .prepare(
      `SELECT o.id, o.user_id, o.total_amount, o.payment_method, o.payment_reference, o.payment_status,
              u.name AS buyer_name, u.phone AS user_phone,
              a.phone_number AS address_phone, a.city, a.subcity_region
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
        payment_status: string;
        buyer_name: string;
        user_phone: string;
        address_phone: string;
        city: string;
        subcity_region: string | null;
      }
    | undefined;

  if (!order) return;

  const items = db
    .prepare(
      `SELECT oi.quantity, p.name_en AS product_name, p.seller_id, u_seller.role AS seller_role,
              u_seller.phone AS seller_user_phone, s.contact_phone AS shop_phone,
              COALESCE(s.shop_name, u_seller.name) AS seller_name
       FROM order_items oi
       JOIN products p ON oi.product_id = p.id
       JOIN users u_seller ON p.seller_id = u_seller.id
       LEFT JOIN shops s ON s.owner_user_id = p.seller_id
       WHERE oi.order_id = ?`
    )
    .all(orderId) as Array<{
      quantity: number;
      product_name: string;
      seller_id: number;
      seller_role: string;
      seller_user_phone: string;
      shop_phone: string | null;
      seller_name: string;
    }>;

  const totalUnits = items.reduce((s, it) => s + Number(it.quantity || 0), 0);
  const firstItemLabel = items[0]
    ? items.length > 1
      ? `${items[0].product_name} (+${items.length - 1} more)`
      : items[0].product_name
    : 'items';
  const amountText = Number(order.total_amount).toLocaleString('en-US');
  const locText = order.subcity_region ? `${order.city} (${order.subcity_region})` : order.city;

  const jobs: Array<Promise<unknown>> = [];

  if (cfg.sms_notify_buyer_on_order) {
    const buyerPhone = order.address_phone || order.user_phone;
    const statusHint =
      order.payment_method === 'COD'
        ? 'Confirmed for Cash on Delivery dispatch.'
        : `Payment (${order.payment_method}${order.payment_reference ? ` Ref ${order.payment_reference}` : ''}) is under Admin verification.`;
    const buyerMsg = `iSaw market: Hello ${order.buyer_name}, your Order #${order.id} (${totalUnits} item${totalUnits === 1 ? '' : 's'}, ${amountText} ETB) has been received. ${statusHint} Track live in Buyer Tracker.`;
    jobs.push(
      dispatchSms({
        phone: buyerPhone,
        role: 'customer',
        userId: order.user_id,
        orderId: order.id,
        eventType: 'order_placed_buyer',
        message: buyerMsg,
      })
    );
  }

  if (cfg.sms_notify_admin_on_order) {
    const adminRecipients = resolveAdminAlertPhones(cfg);
    const refPart = order.payment_reference ? ` · Ref ${order.payment_reference}` : '';
    const adminMsg = `iSaw market Admin Alert: New Order #${order.id} from ${order.buyer_name} (${order.address_phone || order.user_phone}) for ${amountText} ETB via ${order.payment_method}${refPart}. ${firstItemLabel} -> ${locText}.`;
    for (const adm of adminRecipients) {
      jobs.push(
        dispatchSms({
          phone: adm.phone,
          role: 'admin',
          userId: adm.userId,
          orderId: order.id,
          eventType: 'order_placed_admin',
          message: adminMsg,
        })
      );
    }
  }

  if (cfg.sms_notify_seller_on_order && order.payment_method === 'COD') {
    const bySeller = new Map<number, { phone: string; count: number; shopName: string }>();
    for (const it of items) {
      if (it.seller_role === 'admin') continue;
      const phone = it.shop_phone || it.seller_user_phone;
      if (!phone) continue;
      const prev = bySeller.get(it.seller_id);
      if (prev) prev.count += it.quantity;
      else bySeller.set(it.seller_id, { phone, count: it.quantity, shopName: it.seller_name });
    }
    for (const [sellerId, info] of bySeller) {
      jobs.push(
        dispatchSms({
          phone: info.phone,
          role: 'seller',
          userId: sellerId,
          orderId: order.id,
          eventType: 'order_ready_seller',
          message: `iSaw market Seller Alert (${info.shopName}): New Order #${order.id} (${info.count} unit(s)) to ${locText}. Pack and click Ready for Fleet Pickup in Seller Hub.`,
        })
      );
    }
  }

  await Promise.allSettled(jobs);
}

export async function sendOrderMilestoneSms(params: {
  orderId: number;
  eventType: 'payment_approved' | 'payment_rejected' | 'en_route' | 'delivered';
  agentName?: string | null;
  productName?: string | null;
}): Promise<void> {
  const cfg = getSmsConfig();
  if (!cfg.sms_enabled) return;

  const order = db
    .prepare(
      `SELECT o.id, o.user_id, o.total_amount, o.payment_method,
              u.name AS buyer_name, u.phone AS user_phone,
              a.phone_number AS address_phone, a.city, a.subcity_region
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
        buyer_name: string;
        user_phone: string;
        address_phone: string;
        city: string;
        subcity_region: string | null;
      }
    | undefined;
  if (!order) return;

  const buyerPhone = order.address_phone || order.user_phone;
  const amountText = Number(order.total_amount).toLocaleString('en-US');
  const jobs: Array<Promise<unknown>> = [];

  if (cfg.sms_notify_buyer_on_status) {
    let buyerMsg = '';
    if (params.eventType === 'payment_approved') {
      buyerMsg = `iSaw market: Your ${order.payment_method} payment for Order #${order.id} (${amountText} ETB) is verified. Your order is approved for dispatch.`;
    } else if (params.eventType === 'payment_rejected') {
      buyerMsg = `iSaw market: Payment proof for Order #${order.id} could not be verified and the order was cancelled. Open Buyer Tracker for details.`;
    } else if (params.eventType === 'en_route') {
      buyerMsg = `iSaw market: Your Order #${order.id}${params.productName ? ` (${params.productName})` : ''} is En Route with Fleet Agent ${params.agentName || 'Courier'}. Open Buyer Tracker to Accept Delivery and get your 6-char handoff code.`;
    } else if (params.eventType === 'delivered') {
      buyerMsg = `iSaw market: Order #${order.id}${params.productName ? ` (${params.productName})` : ''} has been delivered and verified. Thank you for shopping with iSaw market!`;
    }

    if (buyerMsg) {
      jobs.push(
        dispatchSms({
          phone: buyerPhone,
          role: 'customer',
          userId: order.user_id,
          orderId: order.id,
          eventType: params.eventType,
          message: buyerMsg,
        })
      );
    }
  }

  if (params.eventType === 'payment_approved' && cfg.sms_notify_seller_on_order) {
    const sellerItems = db
      .prepare(
        `SELECT oi.quantity, p.seller_id, u_seller.role AS seller_role,
                u_seller.phone AS seller_user_phone, s.contact_phone AS shop_phone,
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
        seller_user_phone: string;
        shop_phone: string | null;
        seller_name: string;
      }>;

    const bySeller = new Map<number, { phone: string; count: number; shopName: string }>();
    for (const it of sellerItems) {
      const phone = it.shop_phone || it.seller_user_phone;
      if (!phone) continue;
      const prev = bySeller.get(it.seller_id);
      if (prev) prev.count += it.quantity;
      else bySeller.set(it.seller_id, { phone, count: it.quantity, shopName: it.seller_name });
    }
    const locText = order.subcity_region ? `${order.city} (${order.subcity_region})` : order.city;
    for (const [sellerId, info] of bySeller) {
      jobs.push(
        dispatchSms({
          phone: info.phone,
          role: 'seller',
          userId: sellerId,
          orderId: order.id,
          eventType: 'order_ready_seller',
          message: `iSaw market Seller Alert (${info.shopName}): Order #${order.id} payment verified (${info.count} unit(s), held in Escrow). Pack & request Fleet Pickup to ${locText}.`,
        })
      );
    }
  }

  await Promise.allSettled(jobs);
}

export async function sendBulkBroadcastSms(params: {
  rawRecipients: string[];
  message: string;
  adminUserId: number;
}): Promise<{
  totalValid: number;
  sent: number;
  loggedOnly: number;
  failed: number;
  invalidPhones: string[];
  logs: SmsLogRecord[];
}> {
  const seenE164 = new Set<string>();
  const validTargets: string[] = [];
  const invalidPhones: string[] = [];

  for (const raw of params.rawRecipients) {
    const token = raw.trim();
    if (!token) continue;
    const e164 = toEthiopianE164(token);
    if (!e164) {
      if (!invalidPhones.includes(token)) invalidPhones.push(token);
      continue;
    }
    if (!seenE164.has(e164)) {
      seenE164.add(e164);
      validTargets.push(e164);
    }
  }

  const logs: SmsLogRecord[] = [];
  const CHUNK_SIZE = 5;
  for (let i = 0; i < validTargets.length; i += CHUNK_SIZE) {
    const chunk = validTargets.slice(i, i + CHUNK_SIZE);
    const settled = await Promise.allSettled(
      chunk.map((phone) =>
        dispatchSms({
          phone,
          role: 'customer',
          userId: params.adminUserId,
          orderId: null,
          eventType: 'admin_broadcast',
          message: params.message,
        })
      )
    );
    for (const item of settled) {
      if (item.status === 'fulfilled') {
        logs.push(item.value);
      }
    }
  }

  return {
    totalValid: validTargets.length,
    sent: logs.filter((l) => l.status === 'sent').length,
    loggedOnly: logs.filter((l) => l.status === 'logged_only').length,
    failed: logs.filter((l) => l.status === 'failed').length,
    invalidPhones,
    logs,
  };
}


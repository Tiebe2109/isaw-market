import { DatabaseSync } from 'node:sqlite';
import path from 'node:path';
import fs from 'node:fs';
import crypto from 'node:crypto';

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash?: string | null): boolean {
  if (!storedHash || !storedHash.includes(':')) return false;
  const [salt, expectedHex] = storedHash.split(':');
  if (!salt || !expectedHex) return false;
  const actual = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHex, 'hex');
  if (actual.length !== expected.length) return false;
  return crypto.timingSafeEqual(actual, expected);
}

const dataDir = path.join(process.cwd(), 'data');
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

const dbPath = path.join(dataDir, 'ethiomarket.db');
export const db = new DatabaseSync(dbPath);
db.exec('PRAGMA foreign_keys = ON;');
db.exec('PRAGMA journal_mode = WAL;');

export const ADDIS_SUBCITIES = [
  'Addis Ketema',
  'Akaky Kaliti',
  'Arada',
  'Bole',
  'Gulele',
  'Kirkos',
  'Kolfe Keranio',
  'Lemi Kura',
  'Lideta',
  'Nifas Silk-Lafto',
  'Yeka',
] as const;

export const REGIONAL_CITIES = [
  'Adama',
  'Bahir Dar',
  'Dessie',
  'Dire Dawa',
  'Gondar',
  'Hawassa',
  'Jimma',
  'Mekelle',
] as const;

export const SUBCITY_FEES: Record<string, number> = {
  'Addis Ketema': 45,
  'Akaky Kaliti': 70,
  'Arada': 40,
  'Bole': 50,
  'Gulele': 60,
  'Gullele': 60,
  'Kirkos': 45,
  'Kolfe Keranio': 65,
  'Lemi Kura': 60,
  'Lideta': 45,
  'Nifas Silk-Lafto': 55,
  'Yeka': 55,
};

export const CITY_FEES: Record<string, number> = {
  'Adama': 150,
  'Bahir Dar': 250,
  'Dessie': 260,
  'Dire Dawa': 220,
  'Gondar': 280,
  'Hawassa': 200,
  'Jimma': 180,
  'Mekelle': 350,
};

export function normalizeSubcity(subcity?: string | null): string {
  if (!subcity) return '';
  if (subcity.toLowerCase() === 'gullele') return 'Gulele';
  return subcity.trim();
}

export function isAddisAddress(city?: string | null): boolean {
  return (city || '').trim().toLowerCase() === 'addis ababa';
}

export function calcDeliveryFee(
  product: { delivery_type: string; custom_delivery_fee?: number | null },
  address: { city: string; subcity_region?: string | null }
): number {
  if (product.delivery_type === 'free') return 0;
  if (product.delivery_type === 'custom' && product.custom_delivery_fee != null) {
    return Math.max(0, Number(product.custom_delivery_fee));
  }
  if (isAddisAddress(address.city)) {
    const key = normalizeSubcity(address.subcity_region);
    return SUBCITY_FEES[key] ?? 50;
  }
  return CITY_FEES[address.city?.trim()] ?? 200;
}

export interface BulkDiscountTier {
  min_qty: number;
  max_qty: number | null;
  discount_percent: number;
}

export function calcDiscountedUnitPrice(
  basePrice: number,
  quantity: number,
  discounts: BulkDiscountTier[]
): { unitPrice: number; discountPercent: number } {
  let bestDiscount = 0;
  for (const tier of discounts) {
    const minOk = quantity >= tier.min_qty;
    const maxOk = tier.max_qty == null || quantity <= tier.max_qty;
    if (minOk && maxOk && tier.discount_percent > bestDiscount) {
      bestDiscount = tier.discount_percent;
    }
  }
  const unitPrice = Math.round(basePrice * (1 - bestDiscount / 100) * 100) / 100;
  return { unitPrice, discountPercent: bestDiscount };
}

export function generateSecretCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 6; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

export function slugifyShopName(name: string): string {
  const base = name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return base || 'isaw-shop';
}

export function initDatabase() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      phone TEXT NOT NULL UNIQUE,
      email TEXT,
      password_hash TEXT,
      role TEXT NOT NULL DEFAULT 'customer' CHECK(role IN ('customer','seller','agent','admin')),
      region TEXT,
      pickup_address TEXT,
      is_online INTEGER NOT NULL DEFAULT 0,
      otp_code TEXT,
      otp_expiry TEXT,
      status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active','suspended','inactive')),
      suspended_until TEXT,
      suspend_reason TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS addresses (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      label TEXT NOT NULL,
      full_name TEXT NOT NULL,
      phone_number TEXT NOT NULL,
      destination_type TEXT NOT NULL DEFAULT 'addis_ababa' CHECK(destination_type IN ('addis_ababa','outside_addis')),
      city TEXT NOT NULL,
      subcity_region TEXT,
      woreda TEXT,
      specific_address TEXT NOT NULL,
      landmark TEXT,
      postal_code TEXT,
      is_default INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS shops (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      owner_user_id INTEGER NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
      shop_name TEXT NOT NULL,
      slug TEXT NOT NULL UNIQUE,
      description TEXT,
      category TEXT NOT NULL DEFAULT 'Electronics',
      city TEXT NOT NULL DEFAULT 'Addis Ababa',
      subcity_region TEXT,
      pickup_address TEXT NOT NULL,
      contact_phone TEXT,
      logo_url TEXT,
      is_verified INTEGER NOT NULL DEFAULT 1,
      status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active','paused','suspended')),
      moderation_note TEXT,
      moderated_by_admin_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      moderated_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS products (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      seller_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      shop_id INTEGER REFERENCES shops(id) ON DELETE SET NULL,
      name_en TEXT NOT NULL,
      name_am TEXT,
      description_en TEXT NOT NULL,
      description_am TEXT,
      base_price REAL NOT NULL,
      stock_qty INTEGER NOT NULL DEFAULT 0,
      moq INTEGER NOT NULL DEFAULT 1,
      unit_label TEXT NOT NULL DEFAULT 'piece',
      lead_time_days INTEGER NOT NULL DEFAULT 3,
      supply_ability TEXT,
      condition TEXT NOT NULL DEFAULT 'New',
      category TEXT NOT NULL,
      main_image TEXT NOT NULL,
      gallery_images TEXT NOT NULL DEFAULT '[]',
      tiktok_url TEXT,
      delivery_type TEXT NOT NULL DEFAULT 'platform' CHECK(delivery_type IN ('platform','free','custom','cod_only')),
      custom_delivery_fee REAL,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS product_bulk_discounts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
      min_qty INTEGER NOT NULL,
      max_qty INTEGER,
      discount_percent REAL NOT NULL
    );

    CREATE TABLE IF NOT EXISTS cart_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
      quantity INTEGER NOT NULL DEFAULT 1,
      quoted_unit_price REAL,
      rfq_quote_id INTEGER,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(user_id, product_id)
    );

    CREATE TABLE IF NOT EXISTS wishlist (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(user_id, product_id)
    );

    CREATE TABLE IF NOT EXISTS orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      address_id INTEGER NOT NULL REFERENCES addresses(id),
      items_total REAL NOT NULL,
      delivery_total REAL NOT NULL,
      total_amount REAL NOT NULL,
      payment_method TEXT NOT NULL DEFAULT 'COD' CHECK(payment_method IN ('COD','Telebirr','CBE')),
      payment_status TEXT NOT NULL DEFAULT 'COD',
      payment_reference TEXT,
      proof_image TEXT,
      status TEXT NOT NULL DEFAULT 'Approved',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS order_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
      product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
      quantity INTEGER NOT NULL,
      unit_price REAL NOT NULL,
      discount_percent REAL NOT NULL DEFAULT 0,
      price_at_purchase REAL NOT NULL,
      delivery_handler TEXT NOT NULL DEFAULT 'platform' CHECK(delivery_handler IN ('platform','seller')),
      delivery_fee REAL NOT NULL DEFAULT 0,
      delivery_region TEXT NOT NULL DEFAULT 'INSIDE_ADDIS' CHECK(delivery_region IN ('INSIDE_ADDIS','OUTSIDE_ADDIS')),
      item_status TEXT NOT NULL DEFAULT 'assigned',
      secret_code TEXT,
      buyer_accepted INTEGER NOT NULL DEFAULT 0,
      tracking_number TEXT,
      carrier_name TEXT,
      estimated_days TEXT,
      pickup_source TEXT NOT NULL DEFAULT 'hub' CHECK(pickup_source IN ('hub','seller')),
      seller_pickup_address TEXT,
      seller_pickup_note TEXT,
      packed_at TEXT,
      shipped_at TEXT,
      delivered_at TEXT
    );

    CREATE TABLE IF NOT EXISTS deliveries (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_item_id INTEGER NOT NULL UNIQUE REFERENCES order_items(id) ON DELETE CASCADE,
      agent_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      delivery_fee REAL NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'unassigned' CHECK(status IN ('unassigned','assigned','picked_up','on_the_way','pending_approval','delivered','cancelled')),
      agent_submitted_code TEXT,
      failed_code_attempts INTEGER NOT NULL DEFAULT 0,
      reject_reason TEXT,
      reject_note TEXT,
      assigned_at TEXT,
      picked_up_at TEXT,
      on_the_way_at TEXT,
      approved_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS delivery_reports (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_item_id INTEGER NOT NULL REFERENCES order_items(id) ON DELETE CASCADE,
      delivery_id INTEGER REFERENCES deliveries(id) ON DELETE CASCADE,
      agent_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      reason TEXT NOT NULL,
      note TEXT,
      resolved INTEGER NOT NULL DEFAULT 0,
      resolution_note TEXT,
      resolved_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS delivery_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_item_id INTEGER NOT NULL REFERENCES order_items(id) ON DELETE CASCADE,
      order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
      actor_role TEXT NOT NULL,
      actor_name TEXT NOT NULL,
      event_type TEXT NOT NULL,
      message TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      body TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'delivery',
      is_read INTEGER NOT NULL DEFAULT 0,
      link_tab TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS platform_settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS seller_payouts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_item_id INTEGER NOT NULL UNIQUE REFERENCES order_items(id) ON DELETE CASCADE,
      order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
      seller_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      shop_id INTEGER REFERENCES shops(id) ON DELETE SET NULL,
      gross_amount REAL NOT NULL,
      platform_fee REAL NOT NULL DEFAULT 0,
      net_payout_amount REAL NOT NULL,
      buyer_payment_method TEXT NOT NULL,
      buyer_payment_reference TEXT,
      escrow_status TEXT NOT NULL DEFAULT 'held' CHECK(escrow_status IN ('held','ready_for_payout','paid','refunded')),
      payout_method TEXT,
      payout_account TEXT,
      payout_account_name TEXT,
      payout_reference TEXT,
      payout_note TEXT,
      released_by_admin_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      released_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS sms_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      recipient_phone TEXT NOT NULL,
      recipient_role TEXT NOT NULL DEFAULT 'customer' CHECK(recipient_role IN ('customer','admin','seller','agent','test')),
      user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      order_id INTEGER REFERENCES orders(id) ON DELETE SET NULL,
      event_type TEXT NOT NULL,
      message TEXT NOT NULL,
      provider TEXT NOT NULL DEFAULT 'outbox',
      status TEXT NOT NULL DEFAULT 'queued' CHECK(status IN ('queued','sent','logged_only','failed')),
      provider_message_id TEXT,
      error_message TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      sent_at TEXT
    );

    CREATE TABLE IF NOT EXISTS rfqs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      buyer_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'Electronics',
      quantity INTEGER NOT NULL DEFAULT 1,
      unit_label TEXT NOT NULL DEFAULT 'piece',
      target_unit_price REAL,
      destination_city TEXT NOT NULL DEFAULT 'Addis Ababa',
      details TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'open' CHECK(status IN ('open','quoted','accepted','closed')),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS rfq_quotes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      rfq_id INTEGER NOT NULL REFERENCES rfqs(id) ON DELETE CASCADE,
      seller_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      shop_id INTEGER REFERENCES shops(id) ON DELETE SET NULL,
      product_id INTEGER REFERENCES products(id) ON DELETE SET NULL,
      quoted_unit_price REAL NOT NULL,
      moq INTEGER NOT NULL DEFAULT 1,
      lead_time_days INTEGER NOT NULL DEFAULT 3,
      note TEXT,
      status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','accepted','rejected')),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS supplier_inquiries (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      buyer_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      seller_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      product_id INTEGER REFERENCES products(id) ON DELETE SET NULL,
      rfq_id INTEGER REFERENCES rfqs(id) ON DELETE SET NULL,
      subject TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'open' CHECK(status IN ('open','closed')),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS inquiry_messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      inquiry_id INTEGER NOT NULL REFERENCES supplier_inquiries(id) ON DELETE CASCADE,
      sender_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      message TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS bypass_reports (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      source TEXT NOT NULL DEFAULT 'user_report' CHECK(source IN ('user_report','auto_blocked')),
      reporter_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      reported_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      shop_id INTEGER REFERENCES shops(id) ON DELETE SET NULL,
      inquiry_id INTEGER REFERENCES supplier_inquiries(id) ON DELETE SET NULL,
      rfq_id INTEGER REFERENCES rfqs(id) ON DELETE SET NULL,
      reason TEXT NOT NULL,
      details TEXT,
      status TEXT NOT NULL DEFAULT 'open' CHECK(status IN ('open','resolved','dismissed')),
      admin_note TEXT,
      resolved_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      resolved_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS telegram_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      chat_id TEXT NOT NULL,
      recipient_role TEXT NOT NULL DEFAULT 'admin' CHECK(recipient_role IN ('customer','admin','seller','agent','test')),
      user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      order_id INTEGER REFERENCES orders(id) ON DELETE SET NULL,
      event_type TEXT NOT NULL,
      message TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'sent' CHECK(status IN ('sent','logged_only','failed')),
      error_message TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS payment_audit_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
      actor_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      actor_name TEXT NOT NULL,
      actor_role TEXT NOT NULL,
      action TEXT NOT NULL CHECK(action IN ('submitted','proof_viewed','approved','rejected','refunded')),
      payment_method TEXT NOT NULL,
      payment_reference TEXT,
      amount_etb REAL NOT NULL DEFAULT 0,
      note TEXT,
      ip_address TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS service_requests (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      reference_code TEXT NOT NULL UNIQUE,
      user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      service_id TEXT NOT NULL,
      service_name TEXT NOT NULL,
      service_category TEXT NOT NULL,
      full_name TEXT NOT NULL,
      phone TEXT NOT NULL,
      preferred_mode TEXT NOT NULL CHECK(preferred_mode IN ('Online via Telegram/WhatsApp','In-Person Visit')),
      sending_method TEXT NOT NULL DEFAULT 'Share via Telegram / WhatsApp / Email',
      receiving_method TEXT NOT NULL DEFAULT 'Status Update via Phone / Telegram / WhatsApp',
      attachments_json TEXT,
      details TEXT,
      status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','in_progress','completed','cancelled')),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  const srvCols = db.prepare(`PRAGMA table_info(service_requests)`).all() as Array<{ name: string }>;
  if (!srvCols.some((c) => c.name === 'sending_method')) {
    db.exec(`ALTER TABLE service_requests ADD COLUMN sending_method TEXT NOT NULL DEFAULT 'Share via Telegram / WhatsApp / Email'`);
  }
  if (!srvCols.some((c) => c.name === 'receiving_method')) {
    db.exec(`ALTER TABLE service_requests ADD COLUMN receiving_method TEXT NOT NULL DEFAULT 'Status Update via Phone / Telegram / WhatsApp'`);
  }
  if (!srvCols.some((c) => c.name === 'attachments_json')) {
    db.exec(`ALTER TABLE service_requests ADD COLUMN attachments_json TEXT`);
  }

  const userCols = db.prepare(`PRAGMA table_info(users)`).all() as Array<{ name: string }>;
  if (!userCols.some((c) => c.name === 'password_hash')) {
    db.exec(`ALTER TABLE users ADD COLUMN password_hash TEXT`);
  }
  if (!userCols.some((c) => c.name === 'pickup_address')) {
    db.exec(`ALTER TABLE users ADD COLUMN pickup_address TEXT`);
  }
  if (!userCols.some((c) => c.name === 'firebase_uid')) {
    db.exec(`ALTER TABLE users ADD COLUMN firebase_uid TEXT`);
  }
  if (!userCols.some((c) => c.name === 'auth_provider')) {
    db.exec(`ALTER TABLE users ADD COLUMN auth_provider TEXT NOT NULL DEFAULT 'local'`);
  }
  if (!userCols.some((c) => c.name === 'avatar_url')) {
    db.exec(`ALTER TABLE users ADD COLUMN avatar_url TEXT`);
  }
  if (!userCols.some((c) => c.name === 'telegram_chat_id')) {
    db.exec(`ALTER TABLE users ADD COLUMN telegram_chat_id TEXT`);
  }
  if (!userCols.some((c) => c.name === 'telegram_username')) {
    db.exec(`ALTER TABLE users ADD COLUMN telegram_username TEXT`);
  }
  if (!userCols.some((c) => c.name === 'telegram_link_token')) {
    db.exec(`ALTER TABLE users ADD COLUMN telegram_link_token TEXT`);
  }
  if (!userCols.some((c) => c.name === 'telegram_link_expires_at')) {
    db.exec(`ALTER TABLE users ADD COLUMN telegram_link_expires_at TEXT`);
  }
  db.exec(`
    CREATE UNIQUE INDEX IF NOT EXISTS idx_users_firebase_uid
    ON users(firebase_uid)
    WHERE firebase_uid IS NOT NULL;
  `);

  const orderItemCols = db.prepare(`PRAGMA table_info(order_items)`).all() as Array<{ name: string }>;
  if (!orderItemCols.some((c) => c.name === 'pickup_source')) {
    db.exec(`ALTER TABLE order_items ADD COLUMN pickup_source TEXT NOT NULL DEFAULT 'hub'`);
  }
  if (!orderItemCols.some((c) => c.name === 'seller_pickup_address')) {
    db.exec(`ALTER TABLE order_items ADD COLUMN seller_pickup_address TEXT`);
  }
  if (!orderItemCols.some((c) => c.name === 'seller_pickup_note')) {
    db.exec(`ALTER TABLE order_items ADD COLUMN seller_pickup_note TEXT`);
  }
  if (!orderItemCols.some((c) => c.name === 'packed_at')) {
    db.exec(`ALTER TABLE order_items ADD COLUMN packed_at TEXT`);
  }

  const productCols = db.prepare(`PRAGMA table_info(products)`).all() as Array<{ name: string }>;
  if (!productCols.some((c) => c.name === 'shop_id')) {
    db.exec(`ALTER TABLE products ADD COLUMN shop_id INTEGER REFERENCES shops(id) ON DELETE SET NULL`);
  }
  if (!productCols.some((c) => c.name === 'moq')) {
    db.exec(`ALTER TABLE products ADD COLUMN moq INTEGER NOT NULL DEFAULT 1`);
  }
  if (!productCols.some((c) => c.name === 'unit_label')) {
    db.exec(`ALTER TABLE products ADD COLUMN unit_label TEXT NOT NULL DEFAULT 'piece'`);
  }
  if (!productCols.some((c) => c.name === 'lead_time_days')) {
    db.exec(`ALTER TABLE products ADD COLUMN lead_time_days INTEGER NOT NULL DEFAULT 3`);
  }
  if (!productCols.some((c) => c.name === 'supply_ability')) {
    db.exec(`ALTER TABLE products ADD COLUMN supply_ability TEXT`);
  }
  if (!productCols.some((c) => c.name === 'tiktok_url')) {
    db.exec(`ALTER TABLE products ADD COLUMN tiktok_url TEXT`);
  }

  const cartCols = db.prepare(`PRAGMA table_info(cart_items)`).all() as Array<{ name: string }>;
  if (!cartCols.some((c) => c.name === 'quoted_unit_price')) {
    db.exec(`ALTER TABLE cart_items ADD COLUMN quoted_unit_price REAL`);
  }
  if (!cartCols.some((c) => c.name === 'rfq_quote_id')) {
    db.exec(`ALTER TABLE cart_items ADD COLUMN rfq_quote_id INTEGER`);
  }

  const shopCols = db.prepare(`PRAGMA table_info(shops)`).all() as Array<{ name: string }>;
  if (!shopCols.some((c) => c.name === 'payout_method')) {
    db.exec(`ALTER TABLE shops ADD COLUMN payout_method TEXT NOT NULL DEFAULT 'Telebirr'`);
  }
  if (!shopCols.some((c) => c.name === 'payout_account_number')) {
    db.exec(`ALTER TABLE shops ADD COLUMN payout_account_number TEXT`);
  }
  if (!shopCols.some((c) => c.name === 'payout_account_name')) {
    db.exec(`ALTER TABLE shops ADD COLUMN payout_account_name TEXT`);
  }
  if (!shopCols.some((c) => c.name === 'moderation_note')) {
    db.exec(`ALTER TABLE shops ADD COLUMN moderation_note TEXT`);
  }
  if (!shopCols.some((c) => c.name === 'moderated_by_admin_id')) {
    db.exec(`ALTER TABLE shops ADD COLUMN moderated_by_admin_id INTEGER REFERENCES users(id) ON DELETE SET NULL`);
  }
  if (!shopCols.some((c) => c.name === 'moderated_at')) {
    db.exec(`ALTER TABLE shops ADD COLUMN moderated_at TEXT`);
  }

  const orderCols = db.prepare(`PRAGMA table_info(orders)`).all() as Array<{ name: string }>;
  if (!orderCols.some((c) => c.name === 'proof_sha256')) {
    db.exec(`ALTER TABLE orders ADD COLUMN proof_sha256 TEXT`);
  }
  if (!orderCols.some((c) => c.name === 'verified_by_admin_id')) {
    db.exec(`ALTER TABLE orders ADD COLUMN verified_by_admin_id INTEGER REFERENCES users(id) ON DELETE SET NULL`);
  }
  if (!orderCols.some((c) => c.name === 'verified_at')) {
    db.exec(`ALTER TABLE orders ADD COLUMN verified_at TEXT`);
  }
  if (!orderCols.some((c) => c.name === 'verification_note')) {
    db.exec(`ALTER TABLE orders ADD COLUMN verification_note TEXT`);
  }
  if (!orderCols.some((c) => c.name === 'rejection_proof_image')) {
    db.exec(`ALTER TABLE orders ADD COLUMN rejection_proof_image TEXT`);
  }
  db.exec(`
    CREATE INDEX IF NOT EXISTS idx_orders_payment_ref
    ON orders(payment_reference)
    WHERE payment_reference IS NOT NULL;

    CREATE INDEX IF NOT EXISTS idx_orders_proof_sha256
    ON orders(proof_sha256)
    WHERE proof_sha256 IS NOT NULL;

    CREATE INDEX IF NOT EXISTS idx_payment_audit_order
    ON payment_audit_logs(order_id);
  `);

  // Seed default Admin Escrow receiving accounts (Telebirr 0949497301, CBE 1000259612474)
  const insertSetting = db.prepare(`INSERT OR IGNORE INTO platform_settings (key, value) VALUES (?, ?)`);
  insertSetting.run('escrow_telebirr_number', '0949497301');
  insertSetting.run('escrow_telebirr_name', 'iSaw market Escrow (Telebirr)');
  insertSetting.run('escrow_cbe_account', '1000259612474');
  insertSetting.run('escrow_cbe_name', 'iSaw market Escrow (CBE)');

  // Upgrade untouched legacy default labels to iSaw market without altering custom admin edits
  db.exec(`
    UPDATE platform_settings
    SET value = 'iSaw market Escrow (Telebirr)', updated_at = datetime('now')
    WHERE key = 'escrow_telebirr_name' AND value = 'EthioMarket Escrow (Telebirr)';

    UPDATE platform_settings
    SET value = 'iSaw market Escrow (CBE)', updated_at = datetime('now')
    WHERE key = 'escrow_cbe_name' AND value = 'EthioMarket Escrow (CBE)';

    UPDATE users
    SET name = 'iSaw market Operations',
        pickup_address = CASE
          WHEN pickup_address = 'EthioMarket Central Hub, Bole Medhanialem' THEN 'iSaw market Central Hub, Bole Medhanialem'
          ELSE pickup_address
        END
    WHERE name = 'EthioMarket Operations';

    UPDATE shops
    SET shop_name = 'iSaw market Flagship',
        description = CASE
          WHEN description = 'Official EthioMarket flagship hardware & verified electronics hub.'
            THEN 'Official iSaw market wholesale hardware & verified electronics supplier.'
          ELSE description
        END,
        pickup_address = CASE
          WHEN pickup_address = 'EthioMarket Central Hub, Bole Medhanialem'
            THEN 'iSaw market Central Hub, Bole Medhanialem'
          ELSE pickup_address
        END
    WHERE shop_name = 'EthioMarket Flagship';

    UPDATE shops
    SET description = 'Verified partner supplier fulfilled via iSaw market Fleet.'
    WHERE description = 'Verified partner storefront fulfilled via EthioMarket Fleet.';

    UPDATE products
    SET supply_ability = '500 units / month'
    WHERE supply_ability IS NULL OR supply_ability = '';
  `);

  // Seed default SMS alert settings (non-secret routing preferences)
  insertSetting.run('sms_enabled', '1');
  insertSetting.run('sms_admin_phones', '');
  insertSetting.run('sms_notify_admin_on_order', '1');
  insertSetting.run('sms_notify_buyer_on_order', '1');
  insertSetting.run('sms_notify_buyer_on_status', '1');
  insertSetting.run('sms_notify_seller_on_order', '1');

  // Seed default Telegram bot automation settings (for repetitive tasks & live alerts)
  insertSetting.run('telegram_enabled', '1');
  insertSetting.run('telegram_admin_chat_id', '');
  insertSetting.run('telegram_notify_admin_orders', '1');
  insertSetting.run('telegram_notify_buyer_updates', '1');
  insertSetting.run('telegram_notify_seller_updates', '1');

  // Ensure seeded/existing seller items mark pickup_source = 'seller' when owned by a non-admin seller
  db.exec(`
    UPDATE order_items
    SET pickup_source = 'seller'
    WHERE pickup_source = 'hub'
      AND product_id IN (
        SELECT p.id FROM products p JOIN users u ON p.seller_id = u.id WHERE u.role != 'admin'
      );
  `);

  // Ensure existing database rows have real hashed passwords and no hardcoded demo OTPs
  const unhashedUsers = db
    .prepare(`SELECT id FROM users WHERE password_hash IS NULL OR password_hash = ''`)
    .all() as Array<{ id: number }>;
  if (unhashedUsers.length > 0) {
    const updateHash = db.prepare(
      `UPDATE users SET password_hash = ?, otp_code = NULL, otp_expiry = NULL WHERE id = ?`
    );
    for (const u of unhashedUsers) {
      updateHash.run(hashPassword(crypto.randomBytes(24).toString('hex')), u.id);
    }
  }

  seedInitialData();

  // Enforce COD-only restriction: only Admin Flagship items may use 'cod_only'
  db.exec(`
    UPDATE products
    SET delivery_type = 'platform'
    WHERE delivery_type = 'cod_only'
      AND seller_id IN (SELECT id FROM users WHERE role != 'admin');
  `);

  // Backfill shops for any existing seller or admin accounts that do not have a shop row yet
  const legacySellers = db
    .prepare(
      `SELECT u.id, u.name, u.phone, u.role, u.region, u.pickup_address
       FROM users u
       LEFT JOIN shops s ON s.owner_user_id = u.id
       WHERE u.role IN ('seller', 'admin') AND s.id IS NULL`
    )
    .all() as Array<{
      id: number;
      name: string;
      phone: string;
      role: string;
      region: string | null;
      pickup_address: string | null;
    }>;

  for (const s of legacySellers) {
    const shopName = s.role === 'admin' ? 'iSaw market Flagship' : s.name;
    const baseSlug = slugifyShopName(shopName);
    const slug = `${baseSlug}-${s.id}`;
    const pickupAddr =
      s.pickup_address ||
      (s.role === 'admin'
        ? 'iSaw market Central Hub, Bole Medhanialem'
        : `${s.region || 'Addis Ababa'} Storefront`);
    const subcity = ADDIS_SUBCITIES.includes((s.region || '') as (typeof ADDIS_SUBCITIES)[number])
      ? s.region
      : null;
    const city = subcity || !s.region ? 'Addis Ababa' : s.region;

    db.prepare(
      `INSERT OR IGNORE INTO shops (owner_user_id, shop_name, slug, description, category, city, subcity_region, pickup_address, contact_phone, is_verified, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 'active')`
    ).run(
      s.id,
      shopName,
      slug,
      s.role === 'admin'
        ? 'Official iSaw market wholesale hardware & verified electronics supplier.'
        : 'Verified partner supplier fulfilled via iSaw market Fleet.',
      'Electronics',
      city,
      subcity || 'Bole',
      pickupAddr,
      s.phone
    );
  }

  // Link products missing shop_id to their owner's shop
  db.exec(`
    UPDATE products
    SET shop_id = (SELECT s.id FROM shops s WHERE s.owner_user_id = products.seller_id)
    WHERE shop_id IS NULL
      AND EXISTS (SELECT 1 FROM shops s WHERE s.owner_user_id = products.seller_id);
  `);

  // Backfill default payout details for shops missing them
  db.exec(`
    UPDATE shops
    SET payout_account_number = COALESCE(NULLIF(contact_phone, ''), (SELECT u.phone FROM users u WHERE u.id = shops.owner_user_id)),
        payout_account_name = COALESCE(NULLIF(payout_account_name, ''), (SELECT u.name FROM users u WHERE u.id = shops.owner_user_id))
    WHERE payout_account_number IS NULL OR payout_account_number = '';
  `);

  // Backfill seller_payouts for any already-paid third-party order items
  db.exec(`
    INSERT OR IGNORE INTO seller_payouts (
      order_item_id, order_id, seller_id, shop_id, gross_amount, platform_fee, net_payout_amount,
      buyer_payment_method, buyer_payment_reference, escrow_status
    )
    SELECT oi.id,
           oi.order_id,
           p.seller_id,
           p.shop_id,
           ROUND(oi.price_at_purchase * oi.quantity, 2),
           0,
           ROUND(oi.price_at_purchase * oi.quantity, 2),
           o.payment_method,
           o.payment_reference,
           CASE WHEN oi.item_status = 'delivered' THEN 'ready_for_payout' ELSE 'held' END
    FROM order_items oi
    JOIN orders o ON oi.order_id = o.id
    JOIN products p ON oi.product_id = p.id
    JOIN users u ON p.seller_id = u.id
    WHERE u.role != 'admin'
      AND o.payment_status = 'Paid'
      AND o.status != 'Cancelled'
      AND oi.item_status != 'cancelled';
  `);
}

export function logDeliveryEvent(
  orderItemId: number,
  orderId: number,
  actorRole: string,
  actorName: string,
  eventType: string,
  message: string
) {
  db.prepare(
    `INSERT INTO delivery_events (order_item_id, order_id, actor_role, actor_name, event_type, message)
     VALUES (?, ?, ?, ?, ?, ?)`
  ).run(orderItemId, orderId, actorRole, actorName, eventType, message);
}

export function logPaymentAudit(params: {
  orderId: number;
  actorUserId?: number | null;
  actorName: string;
  actorRole: string;
  action: 'submitted' | 'proof_viewed' | 'approved' | 'rejected' | 'refunded';
  paymentMethod: string;
  paymentReference?: string | null;
  amountEtb: number;
  note?: string | null;
  ipAddress?: string | null;
}) {
  db.prepare(
    `INSERT INTO payment_audit_logs (
       order_id, actor_user_id, actor_name, actor_role, action,
       payment_method, payment_reference, amount_etb, note, ip_address
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    params.orderId,
    params.actorUserId ?? null,
    params.actorName,
    params.actorRole,
    params.action,
    params.paymentMethod,
    params.paymentReference || null,
    Number(params.amountEtb || 0),
    params.note || null,
    params.ipAddress || null
  );
}

export function maskPhone(phone?: string | null): string {
  const clean = (phone || '').trim();
  if (!clean || clean.startsWith('google:')) return 'Not provided';
  if (clean.length <= 4) return '••••';
  if (clean.length <= 7) return `${clean.slice(0, 2)}•••${clean.slice(-2)}`;
  return `${clean.slice(0, 4)}••••${clean.slice(-2)}`;
}

export function createNotification(
  userId: number | null | undefined,
  title: string,
  body: string,
  category = 'delivery',
  linkTab?: string
) {
  if (!userId) return;
  db.prepare(
    `INSERT INTO notifications (user_id, title, body, category, link_tab) VALUES (?, ?, ?, ?, ?)`
  ).run(userId, title, body, category, linkTab || null);
}

export function notifyAdmins(title: string, body: string, category = 'alert', linkTab = 'admin') {
  const admins = db.prepare(`SELECT id FROM users WHERE role = 'admin'`).all() as { id: number }[];
  for (const a of admins) {
    createNotification(a.id, title, body, category, linkTab);
  }
}

export function autoAssignAgent(
  deliveryRegion: 'INSIDE_ADDIS' | 'OUTSIDE_ADDIS',
  exactLocation?: string | null
): { id: number; name: string; phone: string; email: string | null; region: string | null } | null {
  const normLoc = normalizeSubcity(exactLocation);

  // 1. Exact subcity/city match, online + active, least busy
  if (normLoc) {
    const exactMatch = db.prepare(
      `SELECT u.id, u.name, u.phone, u.email, u.region
       FROM users u
       LEFT JOIN deliveries d ON d.agent_id = u.id AND d.status NOT IN ('delivered','cancelled')
       WHERE u.role = 'agent'
         AND u.status = 'active'
         AND u.is_online = 1
         AND lower(trim(u.region)) = lower(trim(?))
       GROUP BY u.id
       ORDER BY COUNT(d.id) ASC, u.id ASC
       LIMIT 1`
    ).get(normLoc) as { id: number; name: string; phone: string; email: string | null; region: string | null } | undefined;

    if (exactMatch) return exactMatch;
  }

  // 2. Same delivery zone:
  //    - INSIDE_ADDIS can fall back to any online Addis subcity courier or unscoped courier
  //    - OUTSIDE_ADDIS must NOT fall back to an unrelated regional city (e.g. Bahir Dar -> Adama);
  //      only match explicit 'OUTSIDE_ADDIS' / 'Regional' or unscoped ('') agents.
  const addisSet = Array.from(ADDIS_SUBCITIES).map((s) => s.toLowerCase());
  const candidates = db.prepare(
    `SELECT u.id, u.name, u.phone, u.email, u.region, COUNT(d.id) AS load_count
     FROM users u
     LEFT JOIN deliveries d ON d.agent_id = u.id AND d.status NOT IN ('delivered','cancelled')
     WHERE u.role = 'agent'
       AND u.status = 'active'
       AND u.is_online = 1
     GROUP BY u.id
     ORDER BY load_count ASC, u.id ASC`
  ).all() as Array<{ id: number; name: string; phone: string; email: string | null; region: string | null; load_count: number }>;

  if (candidates.length === 0) return null;

  const zoneMatched = candidates.find((c) => {
    if (!c.region || c.region.trim() === '') return true;
    const reg = normalizeSubcity(c.region).toLowerCase();
    if (deliveryRegion === 'INSIDE_ADDIS') {
      return addisSet.includes(reg) || reg === 'inside_addis' || reg === 'addis ababa';
    }
    return reg === 'outside_addis' || reg === 'regional';
  });

  if (zoneMatched) {
    return {
      id: zoneMatched.id,
      name: zoneMatched.name,
      phone: zoneMatched.phone,
      email: zoneMatched.email,
      region: zoneMatched.region,
    };
  }

  // 3. No zone-compatible online agent available -> queue for Admin manual assignment
  return null;
}

export function checkOrderCompletion(orderId: number) {
  const items = db
    .prepare(`SELECT item_status FROM order_items WHERE order_id = ?`)
    .all(orderId) as { item_status: string }[];

  if (items.length === 0) return;

  const activeItems = items.filter((i) => i.item_status !== 'cancelled');
  if (activeItems.length === 0) {
    db.prepare(`UPDATE orders SET status = 'Cancelled', updated_at = datetime('now') WHERE id = ?`).run(orderId);
    return;
  }

  const allDelivered = activeItems.every((i) => i.item_status === 'delivered');
  const allShippedOrDelivered = activeItems.every(
    (i) => i.item_status === 'delivered' || i.item_status === 'shipped'
  );

  if (allDelivered) {
    db.prepare(
      `UPDATE orders
       SET status = 'completed',
           payment_status = CASE WHEN payment_method = 'COD' AND payment_status = 'COD' THEN 'Paid' ELSE payment_status END,
           updated_at = datetime('now')
       WHERE id = ?`
    ).run(orderId);
  } else if (allShippedOrDelivered) {
    db.prepare(`UPDATE orders SET status = 'partially_complete', updated_at = datetime('now') WHERE id = ?`).run(orderId);
  }
}

function seedInitialData() {
  const count = db.prepare(`SELECT COUNT(*) AS cnt FROM users`).get() as { cnt: number };
  if (count.cnt > 0) return;

  // 1. Seed initial marketplace platform/partner/fleet accounts with random hashed credentials
  const insertUser = db.prepare(
    `INSERT INTO users (name, phone, email, password_hash, role, region, pickup_address, is_online, status)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'active')`
  );

  const randPass = () => hashPassword(crypto.randomBytes(24).toString('hex'));
  insertUser.run('iSaw market Operations', '0911000001', 'ops@isawmarket.et', randPass(), 'admin', 'Bole', 'iSaw market Central Hub, Bole Medhanialem', 1);
  insertUser.run('Addis Tech & Home Partner', '0911000002', 'partner@addistech.et', randPass(), 'seller', 'Kirkos', 'Kirkos, Africa Ave, Tech Plaza 2F Shop #14', 1);
  insertUser.run('Verified Customer', '0911000003', 'customer1@isawmarket.et', randPass(), 'customer', 'Bole', null, 0);
  insertUser.run('Yohannes Bekele', '0911000004', 'yohannes@fleet.et', randPass(), 'agent', 'Bole', null, 1);
  insertUser.run('Bereket Tesfaye', '0911000005', 'bereket@fleet.et', randPass(), 'agent', 'Yeka', null, 1);
  insertUser.run('Chaltu Girma', '0911000006', 'chaltu@fleet.et', randPass(), 'agent', 'Adama', null, 0);

  // 2. Seed Buyer Addresses
  const insertAddr = db.prepare(
    `INSERT INTO addresses (user_id, label, full_name, phone_number, destination_type, city, subcity_region, woreda, specific_address, landmark, is_default)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );
  insertAddr.run(3, 'Home — Bole', 'Abebe Kebede', '0911000003', 'addis_ababa', 'Addis Ababa', 'Bole', 'Woreda 03', 'Cameroon St, Morning Star Bldg 4F', 'Near Edna Mall', 1);
  insertAddr.run(3, 'Office — Kirkos', 'Abebe Kebede', '0911000003', 'addis_ababa', 'Addis Ababa', 'Kirkos', 'Woreda 08', 'Ras Desta Damtew Rd, Kazanchis Tower', 'Opposite InterContinental', 0);
  insertAddr.run(3, 'Warehouse — Adama', 'Abebe Kebede', '0911000003', 'outside_addis', 'Adama', 'Oromia', '', 'Kebele 04 Main Highway Depot', 'Near Ras Hotel Adama', 0);

  // 3. Seed Products (seller_id=1 is Platform Flagship -> handled by platform agents; seller_id=2 is Third-Party Seller -> handled by seller)
  const insertProd = db.prepare(
    `INSERT INTO products (seller_id, name_en, name_am, description_en, description_am, base_price, stock_qty, condition, category, main_image, gallery_images, delivery_type, custom_delivery_fee, is_active)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`
  );

  const p1 = insertProd.run(
    1,
    'HP EliteBook 840 G8 — 11th Gen i7',
    'ኤችፒ ኤሊትቡክ 840 G8 ላፕቶፕ',
    '14-inch FHD IPS anti-glare business ultrabook, Intel Core i7-1165G7, 16GB DDR4 RAM, 512GB NVMe SSD, backlit keyboard, fingerprint reader. Verified by iSaw market inspection.',
    '14 ኢንች ኤችዲ ስክሪን፣ 16GB RAM፣ 512GB SSD፣ ፈጣን እና ዘመናዊ የቢሮ ላፕቶፕ።',
    68500,
    12,
    'Like New',
    'Electronics',
    '/assets/aistudio/prod_1771365301282_216445571_cc49ca54.webp',
    JSON.stringify([
      '/assets/aistudio/prod_1771365301282_216445571_cc49ca54.webp',
      '/assets/aistudio/prod_1771365407786_212802604_65a38990.webp',
    ]),
    'platform',
    null
  ).lastInsertRowid as number;

  const p2 = insertProd.run(
    1,
    'ASUS ROG Zephyrus G16 Studio Edition',
    'አሱስ ROG ዜፊረስ G16',
    '16-inch 240Hz Nebula OLED creator & gaming workstation, Intel Core Ultra 9, RTX 4070 8GB, 32GB LPDDR5X, 1TB PCIe 4.0 SSD. Includes original 240W adapter.',
    'ለግራፊክስ እና ለከፍተኛ ጨዋታ የሚሆን ኃይለኛ ላፕቶፕ።',
    142000,
    5,
    'New',
    'Electronics',
    '/assets/aistudio/prod_1772914194176_394064124_7b077c3f.webp',
    JSON.stringify(['/assets/aistudio/prod_1772914194176_394064124_7b077c3f.webp']),
    'free',
    null
  ).lastInsertRowid as number;

  const p3 = insertProd.run(
    1,
    'Mcdodo Speak A01 AI Translator Earbuds',
    'ማክዶዶ A01 የትርጉም ኤርባድስ',
    'Real-time 130+ language voice translation earbuds with Active Noise Cancellation (ANC + ENC), metallic champagne charging case, 30-hour battery life.',
    '130+ ቋንቋዎችን በቀጥታ የሚተረጉም እና ድምፅ የሚቀንስ ዘመናዊ ኤርባድ።',
    5400,
    34,
    'New',
    'Electronics',
    '/assets/aistudio/prod_1771328542570_547731207_49037a0d.webp',
    JSON.stringify(['/assets/aistudio/prod_1771328542570_547731207_49037a0d.webp']),
    'platform',
    null
  ).lastInsertRowid as number;

  const p4 = insertProd.run(
    1,
    'Flagship Pro 17 — 48MP Triple Camera (256GB)',
    'ፍላግሺፕ ፕሮ ስማርት ስልክ',
    'Aerospace desert-copper titanium chassis, 48MP ProRAW triple-lens array, 5x optical telephoto, 120Hz ProMotion OLED display. Factory unlocked for Ethio Telecom & Safaricom.',
    'ባለ ሶስት 48MP ካሜራ እና 256GB ማከማቻ ያለው ዘመናዊ ስልክ።',
    118000,
    9,
    'New',
    'Electronics',
    '/assets/aistudio/prod_1771289847246_771798142_49037a0d.webp',
    JSON.stringify(['/assets/aistudio/prod_1771289847246_771798142_49037a0d.webp']),
    'cod_only',
    null
  ).lastInsertRowid as number;

  const p5 = insertProd.run(
    2,
    'Handheld Industrial Inkjet Batch Coder',
    'ተንቀሳቃሽ የኢንዱስትሪ ቀን እና ባርኮድ ማተሚያ',
    '4.3-inch touchscreen smart thermal inkjet printer for expiration dates, batch numbers, QR codes, and logos on cartons, bottles, and metal packaging.',
    'በካርቶን፣ በጠርሙስ እና በብረት ላይ የምርት ቀን እና QR ኮድ የሚያትም መሳሪያ።',
    24500,
    14,
    'New',
    'Industrial & Tools',
    '/assets/aistudio/prod_1772272774124_656789936_dee59e3c.webp',
    JSON.stringify(['/assets/aistudio/prod_1772272774124_656789936_dee59e3c.webp']),
    'custom',
    120
  ).lastInsertRowid as number;

  const p6 = insertProd.run(
    2,
    'Foldable Aluminum Ergonomic Laptop Riser',
    'የአሉሚኒየም ላፕቶፕ ማቆሚያ',
    '6-angle adjustable CNC-anodized aluminum laptop stand with non-slip silicone pads and ventilated open frame for 11–17 inch laptops.',
    'ላፕቶፕ እንዳይሞቅ የሚረዳ እና ቁመቱ የሚስተካከል የአሉሚኒየም ማቆሚያ።',
    1650,
    60,
    'New',
    'Accessories',
    '/assets/aistudio/prod_1773301124655_998641011_f50547d4.webp',
    JSON.stringify(['/assets/aistudio/prod_1773301124655_998641011_f50547d4.webp']),
    'free',
    null
  ).lastInsertRowid as number;

  const p7 = insertProd.run(
    2,
    'Creatice Gold-Foil Crystal LED Table Lamp',
    'የወርቅ ቅጠል ክሪስታል የጠረጴዛ መብራት',
    '3-mode dimmable warm/neutral/cool ambient acrylic & brushed brass rechargeable USB-C table lamp for living rooms and hospitality spaces.',
    'ሶስት አይነት ብርሃን ያለው ዘመናዊ የጠረጴዛ መብራት።',
    3800,
    22,
    'New',
    'Home & Garden',
    '/assets/aistudio/prod_1771773840817_13864190_6164d09e.webp',
    JSON.stringify(['/assets/aistudio/prod_1771773840817_13864190_6164d09e.webp']),
    'platform',
    null
  ).lastInsertRowid as number;

  const p8 = insertProd.run(
    1,
    'HP EliteBook 830 G7 — Corporate Fleet Pack',
    'ኤችፒ ኤሊትቡክ 830 G7',
    'Compact 13.3-inch aluminum ultrabook, Intel Core i5 10th Gen, 16GB RAM, 256GB NVMe SSD. Ready for university & office deployment.',
    '13.3 ኢንች ቀላል እና ጠንካራ የቢሮ ላፕቶፕ።',
    49500,
    18,
    'Refurbished',
    'Electronics',
    '/assets/aistudio/prod_1771365407786_212802604_65a38990.webp',
    JSON.stringify(['/assets/aistudio/prod_1771365407786_212802604_65a38990.webp']),
    'platform',
    null
  ).lastInsertRowid as number;

  // Bulk discount tiers
  const insertDisc = db.prepare(
    `INSERT INTO product_bulk_discounts (product_id, min_qty, max_qty, discount_percent) VALUES (?, ?, ?, ?)`
  );
  insertDisc.run(p3, 3, 9, 8);
  insertDisc.run(p3, 10, null, 15);
  insertDisc.run(p6, 2, 4, 10);
  insertDisc.run(p6, 5, null, 18);
  insertDisc.run(p8, 2, null, 6);
  insertDisc.run(p1, 2, null, 5);

  // 4. Seed Realistic Orders Covering Every Stage of the Corrected Delivery System
  const insertOrder = db.prepare(
    `INSERT INTO orders (id, user_id, address_id, items_total, delivery_total, total_amount, payment_method, payment_status, payment_reference, proof_image, status, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );
  const insertOrderItem = db.prepare(
    `INSERT INTO order_items (id, order_id, product_id, quantity, unit_price, discount_percent, price_at_purchase, delivery_handler, delivery_fee, delivery_region, item_status, secret_code, buyer_accepted, tracking_number, carrier_name, estimated_days, shipped_at, delivered_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );
  const insertDelivery = db.prepare(
    `INSERT INTO deliveries (order_item_id, agent_id, delivery_fee, status, agent_submitted_code, failed_code_attempts, assigned_at, picked_up_at, on_the_way_at, approved_at, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );

  // Order #101: COD order with 2 items:
  // - Item 1001 (Platform, Mcdodo Earbuds): on_the_way with Yohannes, buyer accepted & generated code 'K8M4P2'
  // - Item 1002 (Seller-handled, Laptop Riser): waiting_seller_shipment for Dawit
  insertOrder.run(101, 3, 1, 7050, 50, 7100, 'COD', 'COD', null, null, 'Approved', "2026-11-13 09:15:00");
  insertOrderItem.run(1001, 101, p3, 1, 5400, 0, 5400, 'platform', 50, 'INSIDE_ADDIS', 'on_the_way', 'K8M4P2', 1, null, null, null, null, null);
  insertDelivery.run(1001, 4, 50, 'on_the_way', null, 0, '2026-11-13 09:15:10', '2026-11-13 10:05:00', '2026-11-13 11:20:00', null, '2026-11-13 09:15:10');
  logDeliveryEvent(1001, 101, 'system', 'iSaw market Dispatch', 'auto_assigned', 'Auto-assigned to Yohannes Bekele (Bole zone)');
  logDeliveryEvent(1001, 101, 'agent', 'Yohannes Bekele', 'picked_up', 'Package collected from iSaw market Bole Hub');
  logDeliveryEvent(1001, 101, 'agent', 'Yohannes Bekele', 'on_the_way', 'Agent is en route to Cameroon St, Morning Star Bldg');
  logDeliveryEvent(1001, 101, 'customer', 'Abebe Kebede', 'buyer_accepted', 'Buyer confirmed readiness and generated verification code');

  insertOrderItem.run(1002, 101, p6, 1, 1650, 0, 1650, 'seller', 0, 'INSIDE_ADDIS', 'waiting_seller_shipment', null, 0, null, null, null, null, null);
  db.prepare(`UPDATE order_items SET pickup_source = 'seller' WHERE id = 1002`).run();
  logDeliveryEvent(1002, 101, 'system', 'iSaw market Dispatch', 'created', 'Routed to supplier Addis Tech & Home Partner — pack & request Fleet Pickup (buyer address protected)');

  // Order #102: CBE Paid & Approved — Item 1003 is 'pending_approval' (agent Bereket submitted matching code 'X9R7T4' for Admin approval!)
  insertOrder.run(102, 3, 2, 68500, 45, 68545, 'CBE', 'Paid', 'FT26050D5LKK', '/assets/aistudio/proof_100_1772404003440_640cd729.webp', 'Approved', "2026-11-12 14:00:00");
  insertOrderItem.run(1003, 102, p1, 1, 68500, 0, 68500, 'platform', 45, 'INSIDE_ADDIS', 'pending_approval', 'X9R7T4', 1, null, null, null, null, null);
  insertDelivery.run(1003, 5, 45, 'pending_approval', 'X9R7T4', 0, '2026-11-12 14:30:00', '2026-11-12 15:10:00', '2026-11-12 16:00:00', null, '2026-11-12 14:30:00');
  logDeliveryEvent(1003, 102, 'admin', 'Selamawit Tadesse', 'payment_verified', 'CBE transfer FT26050D5LKK verified');
  logDeliveryEvent(1003, 102, 'agent', 'Bereket Tesfaye', 'code_submitted', 'Agent submitted buyer code X9R7T4 for final admin sign-off');

  // Order #103: Outside Addis (Adama) — Unassigned queue because Adama agent Chaltu is offline!
  insertOrder.run(103, 3, 3, 49500, 150, 49650, 'COD', 'COD', null, null, 'Approved', "2026-11-13 06:30:00");
  insertOrderItem.run(1004, 103, p8, 1, 49500, 0, 49500, 'platform', 150, 'OUTSIDE_ADDIS', 'unassigned', null, 0, null, null, null, null, null);
  insertDelivery.run(1004, null, 150, 'unassigned', null, 0, null, null, null, null, '2026-11-13 06:30:00');
  logDeliveryEvent(1004, 103, 'system', 'iSaw market Dispatch', 'unassigned_alert', 'No online agent in Adama — queued for admin assignment');

  // Order #104: CBE Pending Verification (with actual CBE receipt image!) — demonstrates payment-before-dispatch protection
  insertOrder.run(104, 3, 1, 142000, 0, 142000, 'CBE', 'Pending Verification', 'FT26050D5LKK', '/assets/aistudio/proof_100_1772404003440_640cd729.webp', 'Processing', "2026-11-14 02:10:00");
  insertOrderItem.run(1005, 104, p2, 1, 142000, 0, 142000, 'platform', 0, 'INSIDE_ADDIS', 'awaiting_payment', null, 0, null, null, null, null, null);
  logDeliveryEvent(1005, 104, 'customer', 'Abebe Kebede', 'proof_submitted', 'Uploaded CBE receipt FT26050D5LKK — awaiting admin verification before dispatch');

  // Seed one Agent Problem Report for Admin visibility
  db.prepare(
    `INSERT INTO delivery_reports (order_item_id, delivery_id, agent_id, reason, note, resolved)
     VALUES (1001, 1, 4, 'wrong_address', 'Guard at Morning Star gate asked for apartment suite number — waiting on buyer call back.', 0)`
  ).run();

  // Seed welcome notifications
  createNotification(1, 'Pending CBE Proof (#104)', 'Abebe Kebede submitted CBE Ref FT26050D5LKK (142,000 ETB) for verification.', 'payment', 'admin');
  createNotification(1, 'Unassigned Adama Delivery', 'Order #103 (HP EliteBook 830 G7) needs a regional agent assignment.', 'alert', 'admin');
  createNotification(2, 'New Shipment Waiting', 'Order #101: Foldable Aluminum Ergonomic Laptop Riser is ready to ship.', 'order', 'seller');
  createNotification(3, 'Delivery On The Way', 'Yohannes Bekele is en route with your Mcdodo Speak A01 Earbuds (Order #101).', 'delivery', 'track');
  createNotification(4, 'Active Delivery #101', 'Mcdodo Speak A01 AI Translator Earbuds — Buyer accepted, ask for code on arrival.', 'delivery', 'agent');
}

import 'dotenv/config';
import type { DatabaseSync } from 'node:sqlite';
import mysql from 'mysql2/promise';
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

export function toDbTimestamp(ms = Date.now()): string {
  return new Date(ms).toISOString().slice(0, 19).replace('T', ' ');
}

export interface DbRunResult {
  lastInsertRowid: number;
  changes: number;
}

export interface DbQueryRunner {
  readonly dialect: 'sqlite' | 'mysql';
  get<T = Record<string, unknown>>(sql: string, ...params: unknown[]): Promise<T | undefined>;
  all<T = Record<string, unknown>>(sql: string, ...params: unknown[]): Promise<T[]>;
  run(sql: string, ...params: unknown[]): Promise<DbRunResult>;
  exec(sql: string): Promise<void>;
}

export interface DbClient extends DbQueryRunner {
  transaction<T>(fn: (tx: DbQueryRunner) => Promise<T>): Promise<T>;
  close(): Promise<void>;
}

function normalizeParams(params: unknown[]): unknown[] {
  return params.map((p) => (p === undefined ? null : p));
}

function resolveSslOption(urlObj?: URL): mysql.SslOptions | undefined {
  const rawCa = (process.env.MYSQL_SSL_CA || '')
    .trim()
    .replace(/^["']|["']$/g, '')
    .replace(/\\n/g, '\n');
  const rejectUnauthorized =
    process.env.MYSQL_SSL_REJECT_UNAUTHORIZED === 'true'
      ? true
      : process.env.MYSQL_SSL_REJECT_UNAUTHORIZED === 'false'
      ? false
      : Boolean(rawCa);

  if (rawCa) {
    let caContent = rawCa;
    if (!rawCa.includes('BEGIN CERTIFICATE') && fs.existsSync(rawCa)) {
      caContent = fs.readFileSync(rawCa, 'utf8');
    }
    return { ca: caContent, rejectUnauthorized };
  }

  const sslMode = (urlObj?.searchParams.get('ssl-mode') || urlObj?.searchParams.get('sslmode') || '').toUpperCase();
  const sslParam = (urlObj?.searchParams.get('ssl') || '').toLowerCase();
  const envSsl = (process.env.MYSQL_SSL || '').toLowerCase();
  const host = urlObj?.hostname || process.env.MYSQL_HOST || '';

  if (
    sslMode === 'REQUIRED' ||
    sslMode === 'VERIFY_CA' ||
    sslMode === 'VERIFY_IDENTITY' ||
    sslParam === 'true' ||
    sslParam === '1' ||
    envSsl === 'true' ||
    envSsl === '1' ||
    host.endsWith('.aivencloud.com')
  ) {
    return { rejectUnauthorized: process.env.MYSQL_SSL_REJECT_UNAUTHORIZED === 'true' };
  }

  return undefined;
}

function createMysqlPoolFromEnv(): mysql.Pool | null {
  const rawUrl = (process.env.MYSQL_URL || process.env.AIVEN_MYSQL_URL || '')
    .trim()
    .replace(/^["']|["']$/g, '')
    .trim();
  const rawHost = (process.env.MYSQL_HOST || '').trim().replace(/^["']|["']$/g, '');

  if (!rawUrl && !rawHost) {
    return null;
  }

  if (rawUrl) {
    const parsed = new URL(rawUrl);
    const ssl = resolveSslOption(parsed);
    return mysql.createPool({
      host: parsed.hostname,
      port: parsed.port ? Number(parsed.port) : 3306,
      user: decodeURIComponent(parsed.username),
      password: decodeURIComponent(parsed.password),
      database: parsed.pathname.replace(/^\//, '') || 'defaultdb',
      ssl,
      waitForConnections: true,
      connectionLimit: Number(process.env.MYSQL_POOL_SIZE || 10),
      queueLimit: 0,
      timezone: 'Z',
      dateStrings: true,
      multipleStatements: false,
    });
  }

  const ssl = resolveSslOption();
  return mysql.createPool({
    host: rawHost,
    port: Number(process.env.MYSQL_PORT || 3306),
    user: process.env.MYSQL_USER || 'avnadmin',
    password: process.env.MYSQL_PASSWORD || '',
    database: process.env.MYSQL_DATABASE || 'defaultdb',
    ssl,
    waitForConnections: true,
    connectionLimit: Number(process.env.MYSQL_POOL_SIZE || 10),
    queueLimit: 0,
    timezone: 'Z',
    dateStrings: true,
    multipleStatements: false,
  });
}

const mysqlPool = createMysqlPoolFromEnv();

let sqliteInstance: DatabaseSync | null = null;
let sqliteTxChain: Promise<unknown> = Promise.resolve();

async function getSqliteInstance(): Promise<DatabaseSync> {
  if (!sqliteInstance) {
    const { DatabaseSync: SqliteDatabaseSync } = await import('node:sqlite');
    const isServerless = Boolean(process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME);
    const dataDir = isServerless ? path.join('/tmp', 'isawmarket', 'data') : path.join(process.cwd(), 'data');
    if (!fs.existsSync(dataDir)) {
      fs.mkdirSync(dataDir, { recursive: true });
    }
    const dbPath = path.join(dataDir, 'ethiomarket.db');
    sqliteInstance = new SqliteDatabaseSync(dbPath);
    sqliteInstance.exec('PRAGMA foreign_keys = ON;');
    sqliteInstance.exec('PRAGMA journal_mode = WAL;');
  }
  return sqliteInstance;
}

function createSqliteClient(): DbClient {
  const runner: DbQueryRunner = {
    dialect: 'sqlite',
    async get<T = Record<string, unknown>>(sql: string, ...params: unknown[]): Promise<T | undefined> {
      const sdb = await getSqliteInstance();
      return sdb.prepare(sql).get(...(normalizeParams(params) as any[])) as T | undefined;
    },
    async all<T = Record<string, unknown>>(sql: string, ...params: unknown[]): Promise<T[]> {
      const sdb = await getSqliteInstance();
      return sdb.prepare(sql).all(...(normalizeParams(params) as any[])) as T[];
    },
    async run(sql: string, ...params: unknown[]): Promise<DbRunResult> {
      const sdb = await getSqliteInstance();
      const res = sdb.prepare(sql).run(...(normalizeParams(params) as any[]));
      return {
        lastInsertRowid: Number(res.lastInsertRowid || 0),
        changes: Number(res.changes || 0),
      };
    },
    async exec(sql: string): Promise<void> {
      const sdb = await getSqliteInstance();
      sdb.exec(sql);
    },
  };

  return {
    ...runner,
    async transaction<T>(fn: (tx: DbQueryRunner) => Promise<T>): Promise<T> {
      const runTx = async () => {
        const sdb = await getSqliteInstance();
        sdb.exec('BEGIN IMMEDIATE');
        try {
          const result = await fn(runner);
          sdb.exec('COMMIT');
          return result;
        } catch (err) {
          try {
            sdb.exec('ROLLBACK');
          } catch {
            // ignore rollback error
          }
          throw err;
        }
      };
      const next = sqliteTxChain.then(runTx, runTx);
      sqliteTxChain = next.catch(() => {});
      return next;
    },
    async close(): Promise<void> {
      if (sqliteInstance) {
        sqliteInstance.close();
        sqliteInstance = null;
      }
    },
  };
}

function createMysqlClient(pool: mysql.Pool): DbClient {
  const wrapConn = (conn: mysql.Pool | mysql.PoolConnection): DbQueryRunner => ({
    dialect: 'mysql',
    async get<T = Record<string, unknown>>(sql: string, ...params: unknown[]): Promise<T | undefined> {
      const [rows] = await conn.query(sql, normalizeParams(params));
      return (rows as T[])[0];
    },
    async all<T = Record<string, unknown>>(sql: string, ...params: unknown[]): Promise<T[]> {
      const [rows] = await conn.query(sql, normalizeParams(params));
      return rows as T[];
    },
    async run(sql: string, ...params: unknown[]): Promise<DbRunResult> {
      const [result] = await conn.query(sql, normalizeParams(params));
      const res = result as mysql.ResultSetHeader;
      return {
        lastInsertRowid: Number(res.insertId || 0),
        changes: Number(res.affectedRows || 0),
      };
    },
    async exec(sql: string): Promise<void> {
      await conn.query(sql);
    },
  });

  const base = wrapConn(pool);
  return {
    ...base,
    async transaction<T>(fn: (tx: DbQueryRunner) => Promise<T>): Promise<T> {
      const conn = await pool.getConnection();
      await conn.beginTransaction();
      const txRunner = wrapConn(conn);
      try {
        const result = await fn(txRunner);
        await conn.commit();
        return result;
      } catch (err) {
        try {
          await conn.rollback();
        } catch {
          // ignore rollback error
        }
        throw err;
      } finally {
        conn.release();
      }
    },
    async close(): Promise<void> {
      await pool.end();
    },
  };
}

export const db: DbClient = mysqlPool ? createMysqlClient(mysqlPool) : createSqliteClient();
export const isMysql = db.dialect === 'mysql';

export function insertIgnoreSql(rest: string): string {
  return `${db.dialect === 'mysql' ? 'INSERT IGNORE INTO' : 'INSERT OR IGNORE INTO'} ${rest}`;
}

export async function upsertPlatformSetting(
  key: string,
  value: string,
  runner: DbQueryRunner = db
): Promise<void> {
  if (runner.dialect === 'mysql') {
    await runner.run(
      'INSERT INTO platform_settings (`key`, `value`, updated_at) VALUES (?, ?, CURRENT_TIMESTAMP) ON DUPLICATE KEY UPDATE `value` = VALUES(`value`), updated_at = CURRENT_TIMESTAMP',
      key,
      value
    );
  } else {
    await runner.run(
      'INSERT INTO platform_settings (`key`, `value`, updated_at) VALUES (?, ?, CURRENT_TIMESTAMP) ON CONFLICT(`key`) DO UPDATE SET `value` = excluded.`value`, updated_at = CURRENT_TIMESTAMP',
      key,
      value
    );
  }
}

export async function getRawSqliteDb(): Promise<DatabaseSync | null> {
  return mysqlPool ? null : getSqliteInstance();
}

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

async function initSqliteSchema() {
  await db.exec(`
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
      \`condition\` TEXT NOT NULL DEFAULT 'New',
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
      \`key\` TEXT PRIMARY KEY,
      \`value\` TEXT NOT NULL,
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

    CREATE TABLE IF NOT EXISTS misa_teams (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      team_code TEXT NOT NULL UNIQUE,
      team_name TEXT NOT NULL,
      creator_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      creator_name TEXT NOT NULL,
      location_name TEXT NOT NULL,
      base_lat REAL NOT NULL,
      base_lng REAL NOT NULL,
      service_mode TEXT NOT NULL DEFAULT 'mesob' CHECK(service_mode IN ('mesob','separate')),
      payment_mode TEXT NOT NULL DEFAULT 'single_payer' CHECK(payment_mode IN ('single_payer','equb')),
      plan_days INTEGER NOT NULL DEFAULT 5,
      paid_days INTEGER NOT NULL DEFAULT 0,
      used_days INTEGER NOT NULL DEFAULT 0,
      streak_days INTEGER NOT NULL DEFAULT 0,
      free_meals_unlocked INTEGER NOT NULL DEFAULT 0,
      free_meals_claimed INTEGER NOT NULL DEFAULT 0,
      equb_round INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS misa_team_members (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      team_id INTEGER NOT NULL REFERENCES misa_teams(id) ON DELETE CASCADE,
      slot_number INTEGER NOT NULL,
      user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      member_name TEXT NOT NULL,
      phone TEXT,
      wallet_card_code TEXT NOT NULL UNIQUE,
      lat REAL NOT NULL,
      lng REAL NOT NULL,
      distance_meters REAL NOT NULL DEFAULT 0,
      preferred_food_id TEXT NOT NULL DEFAULT 'beyaynetu',
      paid_days INTEGER NOT NULL DEFAULT 0,
      used_days INTEGER NOT NULL DEFAULT 0,
      equb_contributions INTEGER NOT NULL DEFAULT 0,
      is_creator INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(team_id, slot_number)
    );

    CREATE TABLE IF NOT EXISTS misa_wallet_transactions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      team_id INTEGER NOT NULL REFERENCES misa_teams(id) ON DELETE CASCADE,
      member_id INTEGER REFERENCES misa_team_members(id) ON DELETE SET NULL,
      actor_name TEXT NOT NULL,
      tx_type TEXT NOT NULL,
      days_delta INTEGER NOT NULL DEFAULT 0,
      amount_etb REAL NOT NULL DEFAULT 0,
      payment_method TEXT,
      payment_reference TEXT,
      note TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS misa_orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      team_id INTEGER NOT NULL REFERENCES misa_teams(id) ON DELETE CASCADE,
      order_code TEXT NOT NULL UNIQUE,
      day_number INTEGER NOT NULL,
      service_mode TEXT NOT NULL CHECK(service_mode IN ('mesob','separate')),
      items_json TEXT NOT NULL,
      member_count INTEGER NOT NULL DEFAULT 5,
      total_etb REAL NOT NULL DEFAULT 750,
      is_free_reward INTEGER NOT NULL DEFAULT 0,
      delivery_to_name TEXT NOT NULL,
      delivery_location TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'preparing',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS delalaw_houses (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      listing_code TEXT NOT NULL UNIQUE,
      user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      listing_type TEXT NOT NULL CHECK(listing_type IN ('sell','rent')),
      title TEXT NOT NULL,
      subcity TEXT NOT NULL,
      known_place TEXT NOT NULL,
      price_etb REAL NOT NULL,
      bedrooms INTEGER,
      area_sqm INTEGER,
      description TEXT,
      owner_name TEXT,
      owner_phone TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active','pending','closed')),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS delalaw_house_inquiries (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      inquiry_code TEXT NOT NULL UNIQUE,
      house_id INTEGER REFERENCES delalaw_houses(id) ON DELETE CASCADE,
      user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      inquiry_type TEXT NOT NULL CHECK(inquiry_type IN ('buy','rent')),
      inquirer_name TEXT NOT NULL,
      inquirer_phone TEXT NOT NULL,
      preferred_subcity TEXT,
      max_budget_etb REAL,
      message TEXT,
      status TEXT NOT NULL DEFAULT 'new' CHECK(status IN ('new','contacted','closed')),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS delalaw_helpers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      helper_code TEXT NOT NULL UNIQUE,
      user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      full_name TEXT NOT NULL,
      preferred_subcity TEXT NOT NULL,
      preferred_place TEXT NOT NULL,
      worker_phone TEXT NOT NULL,
      min_salary_etb REAL NOT NULL,
      work_arrangement TEXT NOT NULL DEFAULT 'flexible' CHECK(work_arrangement IN ('live_in','daily_commute','flexible')),
      skills_note TEXT,
      status TEXT NOT NULL DEFAULT 'available' CHECK(status IN ('available','placed','paused')),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS delalaw_hire_requests (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      request_code TEXT NOT NULL UNIQUE,
      helper_id INTEGER REFERENCES delalaw_helpers(id) ON DELETE SET NULL,
      user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      employer_name TEXT NOT NULL,
      employer_phone TEXT NOT NULL,
      work_subcity TEXT NOT NULL,
      work_place TEXT NOT NULL,
      max_salary_etb REAL NOT NULL,
      notes TEXT,
      status TEXT NOT NULL DEFAULT 'open' CHECK(status IN ('open','matched','closed')),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  const ensureCol = async (table: string, col: string, definition: string) => {
    const cols = await db.all<{ name: string }>(`PRAGMA table_info(${table})`);
    if (!cols.some((c) => c.name === col)) {
      await db.exec(`ALTER TABLE ${table} ADD COLUMN ${col} ${definition}`);
    }
  };

  await ensureCol('service_requests', 'sending_method', `TEXT NOT NULL DEFAULT 'Share via Telegram / WhatsApp / Email'`);
  await ensureCol('service_requests', 'receiving_method', `TEXT NOT NULL DEFAULT 'Status Update via Phone / Telegram / WhatsApp'`);
  await ensureCol('service_requests', 'attachments_json', `TEXT`);

  await ensureCol('users', 'password_hash', `TEXT`);
  await ensureCol('users', 'pickup_address', `TEXT`);
  await ensureCol('users', 'firebase_uid', `TEXT`);
  await ensureCol('users', 'auth_provider', `TEXT NOT NULL DEFAULT 'local'`);
  await ensureCol('users', 'avatar_url', `TEXT`);
  await ensureCol('users', 'telegram_chat_id', `TEXT`);
  await ensureCol('users', 'telegram_username', `TEXT`);
  await ensureCol('users', 'telegram_link_token', `TEXT`);
  await ensureCol('users', 'telegram_link_expires_at', `TEXT`);
  await db.exec(`
    CREATE UNIQUE INDEX IF NOT EXISTS idx_users_firebase_uid
    ON users(firebase_uid)
    WHERE firebase_uid IS NOT NULL;
  `);

  await ensureCol('order_items', 'pickup_source', `TEXT NOT NULL DEFAULT 'hub'`);
  await ensureCol('order_items', 'seller_pickup_address', `TEXT`);
  await ensureCol('order_items', 'seller_pickup_note', `TEXT`);
  await ensureCol('order_items', 'packed_at', `TEXT`);

  await ensureCol('products', 'shop_id', `INTEGER REFERENCES shops(id) ON DELETE SET NULL`);
  await ensureCol('products', 'moq', `INTEGER NOT NULL DEFAULT 1`);
  await ensureCol('products', 'unit_label', `TEXT NOT NULL DEFAULT 'piece'`);
  await ensureCol('products', 'lead_time_days', `INTEGER NOT NULL DEFAULT 3`);
  await ensureCol('products', 'supply_ability', `TEXT`);
  await ensureCol('products', 'tiktok_url', `TEXT`);

  await ensureCol('cart_items', 'quoted_unit_price', `REAL`);
  await ensureCol('cart_items', 'rfq_quote_id', `INTEGER`);

  await ensureCol('shops', 'payout_method', `TEXT NOT NULL DEFAULT 'Telebirr'`);
  await ensureCol('shops', 'payout_account_number', `TEXT`);
  await ensureCol('shops', 'payout_account_name', `TEXT`);
  await ensureCol('shops', 'moderation_note', `TEXT`);
  await ensureCol('shops', 'moderated_by_admin_id', `INTEGER REFERENCES users(id) ON DELETE SET NULL`);
  await ensureCol('shops', 'moderated_at', `TEXT`);

  await ensureCol('orders', 'proof_sha256', `TEXT`);
  await ensureCol('orders', 'verified_by_admin_id', `INTEGER REFERENCES users(id) ON DELETE SET NULL`);
  await ensureCol('orders', 'verified_at', `TEXT`);
  await ensureCol('orders', 'verification_note', `TEXT`);
  await ensureCol('orders', 'rejection_proof_image', `TEXT`);

  await db.exec(`
    CREATE INDEX IF NOT EXISTS idx_orders_payment_ref
    ON orders(payment_reference)
    WHERE payment_reference IS NOT NULL;

    CREATE INDEX IF NOT EXISTS idx_orders_proof_sha256
    ON orders(proof_sha256)
    WHERE proof_sha256 IS NOT NULL;

    CREATE INDEX IF NOT EXISTS idx_payment_audit_order
    ON payment_audit_logs(order_id);
  `);
}

export const MYSQL_SCHEMA_STATEMENTS: string[] = [
  `CREATE TABLE IF NOT EXISTS users (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    phone VARCHAR(64) NOT NULL UNIQUE,
    email VARCHAR(255) NULL,
    password_hash VARCHAR(255) NULL,
    role VARCHAR(32) NOT NULL DEFAULT 'customer',
    region VARCHAR(128) NULL,
    pickup_address TEXT NULL,
    is_online TINYINT(1) NOT NULL DEFAULT 0,
    otp_code VARCHAR(32) NULL,
    otp_expiry VARCHAR(64) NULL,
    status VARCHAR(32) NOT NULL DEFAULT 'active',
    suspended_until VARCHAR(64) NULL,
    suspend_reason TEXT NULL,
    firebase_uid VARCHAR(191) NULL UNIQUE,
    auth_provider VARCHAR(32) NOT NULL DEFAULT 'local',
    avatar_url TEXT NULL,
    telegram_chat_id VARCHAR(64) NULL,
    telegram_username VARCHAR(128) NULL,
    telegram_link_token VARCHAR(128) NULL,
    telegram_link_expires_at VARCHAR(64) NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

  `CREATE TABLE IF NOT EXISTS addresses (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    label VARCHAR(128) NOT NULL,
    full_name VARCHAR(255) NOT NULL,
    phone_number VARCHAR(64) NOT NULL,
    destination_type VARCHAR(32) NOT NULL DEFAULT 'addis_ababa',
    city VARCHAR(128) NOT NULL,
    subcity_region VARCHAR(128) NULL,
    woreda VARCHAR(64) NULL,
    specific_address TEXT NOT NULL,
    landmark TEXT NULL,
    postal_code VARCHAR(32) NULL,
    is_default TINYINT(1) NOT NULL DEFAULT 0,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_addresses_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

  `CREATE TABLE IF NOT EXISTS shops (
    id INT AUTO_INCREMENT PRIMARY KEY,
    owner_user_id INT NOT NULL UNIQUE,
    shop_name VARCHAR(255) NOT NULL,
    slug VARCHAR(191) NOT NULL UNIQUE,
    description TEXT NULL,
    category VARCHAR(128) NOT NULL DEFAULT 'Electronics',
    city VARCHAR(128) NOT NULL DEFAULT 'Addis Ababa',
    subcity_region VARCHAR(128) NULL,
    pickup_address TEXT NOT NULL,
    contact_phone VARCHAR(64) NULL,
    logo_url MEDIUMTEXT NULL,
    is_verified TINYINT(1) NOT NULL DEFAULT 1,
    status VARCHAR(32) NOT NULL DEFAULT 'active',
    payout_method VARCHAR(64) NOT NULL DEFAULT 'Telebirr',
    payout_account_number VARCHAR(128) NULL,
    payout_account_name VARCHAR(255) NULL,
    moderation_note TEXT NULL,
    moderated_by_admin_id INT NULL,
    moderated_at DATETIME NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_shops_owner FOREIGN KEY (owner_user_id) REFERENCES users(id) ON DELETE CASCADE,
    CONSTRAINT fk_shops_mod_admin FOREIGN KEY (moderated_by_admin_id) REFERENCES users(id) ON DELETE SET NULL
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

  `CREATE TABLE IF NOT EXISTS products (
    id INT AUTO_INCREMENT PRIMARY KEY,
    seller_id INT NOT NULL,
    shop_id INT NULL,
    name_en VARCHAR(255) NOT NULL,
    name_am VARCHAR(255) NULL,
    description_en TEXT NOT NULL,
    description_am TEXT NULL,
    base_price DOUBLE NOT NULL,
    stock_qty INT NOT NULL DEFAULT 0,
    moq INT NOT NULL DEFAULT 1,
    unit_label VARCHAR(64) NOT NULL DEFAULT 'piece',
    lead_time_days INT NOT NULL DEFAULT 3,
    supply_ability VARCHAR(255) NULL,
    \`condition\` VARCHAR(64) NOT NULL DEFAULT 'New',
    category VARCHAR(128) NOT NULL,
    main_image MEDIUMTEXT NOT NULL,
    gallery_images MEDIUMTEXT NOT NULL,
    tiktok_url VARCHAR(512) NULL,
    delivery_type VARCHAR(32) NOT NULL DEFAULT 'platform',
    custom_delivery_fee DOUBLE NULL,
    is_active TINYINT(1) NOT NULL DEFAULT 1,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_products_seller FOREIGN KEY (seller_id) REFERENCES users(id) ON DELETE CASCADE,
    CONSTRAINT fk_products_shop FOREIGN KEY (shop_id) REFERENCES shops(id) ON DELETE SET NULL
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

  `CREATE TABLE IF NOT EXISTS product_bulk_discounts (
    id INT AUTO_INCREMENT PRIMARY KEY,
    product_id INT NOT NULL,
    min_qty INT NOT NULL,
    max_qty INT NULL,
    discount_percent DOUBLE NOT NULL,
    CONSTRAINT fk_discounts_product FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

  `CREATE TABLE IF NOT EXISTS cart_items (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    product_id INT NOT NULL,
    quantity INT NOT NULL DEFAULT 1,
    quoted_unit_price DOUBLE NULL,
    rfq_quote_id INT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uq_cart_user_product (user_id, product_id),
    CONSTRAINT fk_cart_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    CONSTRAINT fk_cart_product FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

  `CREATE TABLE IF NOT EXISTS wishlist (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    product_id INT NOT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uq_wishlist_user_product (user_id, product_id),
    CONSTRAINT fk_wishlist_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    CONSTRAINT fk_wishlist_product FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

  `CREATE TABLE IF NOT EXISTS orders (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    address_id INT NOT NULL,
    items_total DOUBLE NOT NULL,
    delivery_total DOUBLE NOT NULL,
    total_amount DOUBLE NOT NULL,
    payment_method VARCHAR(32) NOT NULL DEFAULT 'COD',
    payment_status VARCHAR(64) NOT NULL DEFAULT 'COD',
    payment_reference VARCHAR(191) NULL,
    proof_image MEDIUMTEXT NULL,
    proof_sha256 VARCHAR(128) NULL,
    verified_by_admin_id INT NULL,
    verified_at DATETIME NULL,
    verification_note TEXT NULL,
    rejection_proof_image MEDIUMTEXT NULL,
    status VARCHAR(64) NOT NULL DEFAULT 'Approved',
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_orders_payment_ref (payment_reference),
    INDEX idx_orders_proof_sha256 (proof_sha256),
    CONSTRAINT fk_orders_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    CONSTRAINT fk_orders_address FOREIGN KEY (address_id) REFERENCES addresses(id),
    CONSTRAINT fk_orders_verified_admin FOREIGN KEY (verified_by_admin_id) REFERENCES users(id) ON DELETE SET NULL
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

  `CREATE TABLE IF NOT EXISTS order_items (
    id INT AUTO_INCREMENT PRIMARY KEY,
    order_id INT NOT NULL,
    product_id INT NOT NULL,
    quantity INT NOT NULL,
    unit_price DOUBLE NOT NULL,
    discount_percent DOUBLE NOT NULL DEFAULT 0,
    price_at_purchase DOUBLE NOT NULL,
    delivery_handler VARCHAR(32) NOT NULL DEFAULT 'platform',
    delivery_fee DOUBLE NOT NULL DEFAULT 0,
    delivery_region VARCHAR(32) NOT NULL DEFAULT 'INSIDE_ADDIS',
    item_status VARCHAR(64) NOT NULL DEFAULT 'assigned',
    secret_code VARCHAR(32) NULL,
    buyer_accepted TINYINT(1) NOT NULL DEFAULT 0,
    tracking_number VARCHAR(128) NULL,
    carrier_name VARCHAR(128) NULL,
    estimated_days VARCHAR(64) NULL,
    pickup_source VARCHAR(32) NOT NULL DEFAULT 'hub',
    seller_pickup_address TEXT NULL,
    seller_pickup_note TEXT NULL,
    packed_at DATETIME NULL,
    shipped_at DATETIME NULL,
    delivered_at DATETIME NULL,
    CONSTRAINT fk_order_items_order FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE,
    CONSTRAINT fk_order_items_product FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

  `CREATE TABLE IF NOT EXISTS deliveries (
    id INT AUTO_INCREMENT PRIMARY KEY,
    order_item_id INT NOT NULL UNIQUE,
    agent_id INT NULL,
    delivery_fee DOUBLE NOT NULL DEFAULT 0,
    status VARCHAR(32) NOT NULL DEFAULT 'unassigned',
    agent_submitted_code VARCHAR(32) NULL,
    failed_code_attempts INT NOT NULL DEFAULT 0,
    reject_reason VARCHAR(255) NULL,
    reject_note TEXT NULL,
    assigned_at DATETIME NULL,
    picked_up_at DATETIME NULL,
    on_the_way_at DATETIME NULL,
    approved_at DATETIME NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_deliveries_item FOREIGN KEY (order_item_id) REFERENCES order_items(id) ON DELETE CASCADE,
    CONSTRAINT fk_deliveries_agent FOREIGN KEY (agent_id) REFERENCES users(id) ON DELETE SET NULL
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

  `CREATE TABLE IF NOT EXISTS delivery_reports (
    id INT AUTO_INCREMENT PRIMARY KEY,
    order_item_id INT NOT NULL,
    delivery_id INT NULL,
    agent_id INT NOT NULL,
    reason VARCHAR(255) NOT NULL,
    note TEXT NULL,
    resolved TINYINT(1) NOT NULL DEFAULT 0,
    resolution_note TEXT NULL,
    resolved_at DATETIME NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_del_reports_item FOREIGN KEY (order_item_id) REFERENCES order_items(id) ON DELETE CASCADE,
    CONSTRAINT fk_del_reports_del FOREIGN KEY (delivery_id) REFERENCES deliveries(id) ON DELETE CASCADE,
    CONSTRAINT fk_del_reports_agent FOREIGN KEY (agent_id) REFERENCES users(id) ON DELETE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

  `CREATE TABLE IF NOT EXISTS delivery_events (
    id INT AUTO_INCREMENT PRIMARY KEY,
    order_item_id INT NOT NULL,
    order_id INT NOT NULL,
    actor_role VARCHAR(64) NOT NULL,
    actor_name VARCHAR(255) NOT NULL,
    event_type VARCHAR(128) NOT NULL,
    message TEXT NOT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_del_events_item FOREIGN KEY (order_item_id) REFERENCES order_items(id) ON DELETE CASCADE,
    CONSTRAINT fk_del_events_order FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

  `CREATE TABLE IF NOT EXISTS notifications (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    title VARCHAR(255) NOT NULL,
    body TEXT NOT NULL,
    category VARCHAR(64) NOT NULL DEFAULT 'delivery',
    is_read TINYINT(1) NOT NULL DEFAULT 0,
    link_tab VARCHAR(64) NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_notifications_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

  `CREATE TABLE IF NOT EXISTS platform_settings (
    \`key\` VARCHAR(191) PRIMARY KEY,
    \`value\` TEXT NOT NULL,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

  `CREATE TABLE IF NOT EXISTS seller_payouts (
    id INT AUTO_INCREMENT PRIMARY KEY,
    order_item_id INT NOT NULL UNIQUE,
    order_id INT NOT NULL,
    seller_id INT NOT NULL,
    shop_id INT NULL,
    gross_amount DOUBLE NOT NULL,
    platform_fee DOUBLE NOT NULL DEFAULT 0,
    net_payout_amount DOUBLE NOT NULL,
    buyer_payment_method VARCHAR(64) NOT NULL,
    buyer_payment_reference VARCHAR(191) NULL,
    escrow_status VARCHAR(32) NOT NULL DEFAULT 'held',
    payout_method VARCHAR(64) NULL,
    payout_account VARCHAR(128) NULL,
    payout_account_name VARCHAR(255) NULL,
    payout_reference VARCHAR(191) NULL,
    payout_note TEXT NULL,
    released_by_admin_id INT NULL,
    released_at DATETIME NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_payouts_item FOREIGN KEY (order_item_id) REFERENCES order_items(id) ON DELETE CASCADE,
    CONSTRAINT fk_payouts_order FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE,
    CONSTRAINT fk_payouts_seller FOREIGN KEY (seller_id) REFERENCES users(id) ON DELETE CASCADE,
    CONSTRAINT fk_payouts_shop FOREIGN KEY (shop_id) REFERENCES shops(id) ON DELETE SET NULL,
    CONSTRAINT fk_payouts_admin FOREIGN KEY (released_by_admin_id) REFERENCES users(id) ON DELETE SET NULL
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

  `CREATE TABLE IF NOT EXISTS sms_logs (
    id INT AUTO_INCREMENT PRIMARY KEY,
    recipient_phone VARCHAR(64) NOT NULL,
    recipient_role VARCHAR(32) NOT NULL DEFAULT 'customer',
    user_id INT NULL,
    order_id INT NULL,
    event_type VARCHAR(128) NOT NULL,
    message TEXT NOT NULL,
    provider VARCHAR(64) NOT NULL DEFAULT 'outbox',
    status VARCHAR(32) NOT NULL DEFAULT 'queued',
    provider_message_id VARCHAR(191) NULL,
    error_message TEXT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    sent_at DATETIME NULL,
    CONSTRAINT fk_sms_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL,
    CONSTRAINT fk_sms_order FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE SET NULL
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

  `CREATE TABLE IF NOT EXISTS rfqs (
    id INT AUTO_INCREMENT PRIMARY KEY,
    buyer_id INT NOT NULL,
    title VARCHAR(255) NOT NULL,
    category VARCHAR(128) NOT NULL DEFAULT 'Electronics',
    quantity INT NOT NULL DEFAULT 1,
    unit_label VARCHAR(64) NOT NULL DEFAULT 'piece',
    target_unit_price DOUBLE NULL,
    destination_city VARCHAR(128) NOT NULL DEFAULT 'Addis Ababa',
    details TEXT NOT NULL,
    status VARCHAR(32) NOT NULL DEFAULT 'open',
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_rfqs_buyer FOREIGN KEY (buyer_id) REFERENCES users(id) ON DELETE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

  `CREATE TABLE IF NOT EXISTS rfq_quotes (
    id INT AUTO_INCREMENT PRIMARY KEY,
    rfq_id INT NOT NULL,
    seller_id INT NOT NULL,
    shop_id INT NULL,
    product_id INT NULL,
    quoted_unit_price DOUBLE NOT NULL,
    moq INT NOT NULL DEFAULT 1,
    lead_time_days INT NOT NULL DEFAULT 3,
    note TEXT NULL,
    status VARCHAR(32) NOT NULL DEFAULT 'pending',
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_rfq_quotes_rfq FOREIGN KEY (rfq_id) REFERENCES rfqs(id) ON DELETE CASCADE,
    CONSTRAINT fk_rfq_quotes_seller FOREIGN KEY (seller_id) REFERENCES users(id) ON DELETE CASCADE,
    CONSTRAINT fk_rfq_quotes_shop FOREIGN KEY (shop_id) REFERENCES shops(id) ON DELETE SET NULL,
    CONSTRAINT fk_rfq_quotes_product FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE SET NULL
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

  `CREATE TABLE IF NOT EXISTS supplier_inquiries (
    id INT AUTO_INCREMENT PRIMARY KEY,
    buyer_id INT NOT NULL,
    seller_id INT NOT NULL,
    product_id INT NULL,
    rfq_id INT NULL,
    subject VARCHAR(255) NOT NULL,
    status VARCHAR(32) NOT NULL DEFAULT 'open',
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_inq_buyer FOREIGN KEY (buyer_id) REFERENCES users(id) ON DELETE CASCADE,
    CONSTRAINT fk_inq_seller FOREIGN KEY (seller_id) REFERENCES users(id) ON DELETE CASCADE,
    CONSTRAINT fk_inq_product FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE SET NULL,
    CONSTRAINT fk_inq_rfq FOREIGN KEY (rfq_id) REFERENCES rfqs(id) ON DELETE SET NULL
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

  `CREATE TABLE IF NOT EXISTS inquiry_messages (
    id INT AUTO_INCREMENT PRIMARY KEY,
    inquiry_id INT NOT NULL,
    sender_id INT NOT NULL,
    message TEXT NOT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_inq_msg_inq FOREIGN KEY (inquiry_id) REFERENCES supplier_inquiries(id) ON DELETE CASCADE,
    CONSTRAINT fk_inq_msg_sender FOREIGN KEY (sender_id) REFERENCES users(id) ON DELETE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

  `CREATE TABLE IF NOT EXISTS bypass_reports (
    id INT AUTO_INCREMENT PRIMARY KEY,
    source VARCHAR(32) NOT NULL DEFAULT 'user_report',
    reporter_user_id INT NULL,
    reported_user_id INT NULL,
    shop_id INT NULL,
    inquiry_id INT NULL,
    rfq_id INT NULL,
    reason VARCHAR(255) NOT NULL,
    details TEXT NULL,
    status VARCHAR(32) NOT NULL DEFAULT 'open',
    admin_note TEXT NULL,
    resolved_by INT NULL,
    resolved_at DATETIME NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_bypass_reporter FOREIGN KEY (reporter_user_id) REFERENCES users(id) ON DELETE SET NULL,
    CONSTRAINT fk_bypass_reported FOREIGN KEY (reported_user_id) REFERENCES users(id) ON DELETE SET NULL,
    CONSTRAINT fk_bypass_shop FOREIGN KEY (shop_id) REFERENCES shops(id) ON DELETE SET NULL,
    CONSTRAINT fk_bypass_inq FOREIGN KEY (inquiry_id) REFERENCES supplier_inquiries(id) ON DELETE SET NULL,
    CONSTRAINT fk_bypass_rfq FOREIGN KEY (rfq_id) REFERENCES rfqs(id) ON DELETE SET NULL,
    CONSTRAINT fk_bypass_resolved FOREIGN KEY (resolved_by) REFERENCES users(id) ON DELETE SET NULL
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

  `CREATE TABLE IF NOT EXISTS telegram_logs (
    id INT AUTO_INCREMENT PRIMARY KEY,
    chat_id VARCHAR(64) NOT NULL,
    recipient_role VARCHAR(32) NOT NULL DEFAULT 'admin',
    user_id INT NULL,
    order_id INT NULL,
    event_type VARCHAR(128) NOT NULL,
    message TEXT NOT NULL,
    status VARCHAR(32) NOT NULL DEFAULT 'sent',
    error_message TEXT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_tg_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL,
    CONSTRAINT fk_tg_order FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE SET NULL
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

  `CREATE TABLE IF NOT EXISTS payment_audit_logs (
    id INT AUTO_INCREMENT PRIMARY KEY,
    order_id INT NOT NULL,
    actor_user_id INT NULL,
    actor_name VARCHAR(255) NOT NULL,
    actor_role VARCHAR(64) NOT NULL,
    action VARCHAR(32) NOT NULL,
    payment_method VARCHAR(64) NOT NULL,
    payment_reference VARCHAR(191) NULL,
    amount_etb DOUBLE NOT NULL DEFAULT 0,
    note TEXT NULL,
    ip_address VARCHAR(64) NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_payment_audit_order (order_id),
    CONSTRAINT fk_pay_audit_order FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE,
    CONSTRAINT fk_pay_audit_actor FOREIGN KEY (actor_user_id) REFERENCES users(id) ON DELETE SET NULL
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

  `CREATE TABLE IF NOT EXISTS service_requests (
    id INT AUTO_INCREMENT PRIMARY KEY,
    reference_code VARCHAR(191) NOT NULL UNIQUE,
    user_id INT NULL,
    service_id VARCHAR(128) NOT NULL,
    service_name VARCHAR(255) NOT NULL,
    service_category VARCHAR(128) NOT NULL,
    full_name VARCHAR(255) NOT NULL,
    phone VARCHAR(64) NOT NULL,
    preferred_mode VARCHAR(64) NOT NULL,
    sending_method VARCHAR(191) NOT NULL DEFAULT 'Share via Telegram / WhatsApp / Email',
    receiving_method VARCHAR(191) NOT NULL DEFAULT 'Status Update via Phone / Telegram / WhatsApp',
    attachments_json MEDIUMTEXT NULL,
    details TEXT NULL,
    status VARCHAR(32) NOT NULL DEFAULT 'pending',
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_service_req_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

  `CREATE TABLE IF NOT EXISTS misa_teams (
    id INT AUTO_INCREMENT PRIMARY KEY,
    team_code VARCHAR(32) NOT NULL UNIQUE,
    team_name VARCHAR(255) NOT NULL,
    creator_user_id INT NOT NULL,
    creator_name VARCHAR(255) NOT NULL,
    location_name VARCHAR(255) NOT NULL,
    base_lat DOUBLE NOT NULL,
    base_lng DOUBLE NOT NULL,
    service_mode VARCHAR(32) NOT NULL DEFAULT 'mesob',
    payment_mode VARCHAR(32) NOT NULL DEFAULT 'single_payer',
    plan_days INT NOT NULL DEFAULT 5,
    paid_days INT NOT NULL DEFAULT 0,
    used_days INT NOT NULL DEFAULT 0,
    streak_days INT NOT NULL DEFAULT 0,
    free_meals_unlocked INT NOT NULL DEFAULT 0,
    free_meals_claimed INT NOT NULL DEFAULT 0,
    equb_round INT NOT NULL DEFAULT 1,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_misa_team_creator FOREIGN KEY (creator_user_id) REFERENCES users(id) ON DELETE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

  `CREATE TABLE IF NOT EXISTS misa_team_members (
    id INT AUTO_INCREMENT PRIMARY KEY,
    team_id INT NOT NULL,
    slot_number INT NOT NULL,
    user_id INT NULL,
    member_name VARCHAR(255) NOT NULL,
    phone VARCHAR(64) NULL,
    wallet_card_code VARCHAR(64) NOT NULL UNIQUE,
    lat DOUBLE NOT NULL,
    lng DOUBLE NOT NULL,
    distance_meters DOUBLE NOT NULL DEFAULT 0,
    preferred_food_id VARCHAR(64) NOT NULL DEFAULT 'beyaynetu',
    paid_days INT NOT NULL DEFAULT 0,
    used_days INT NOT NULL DEFAULT 0,
    equb_contributions INT NOT NULL DEFAULT 0,
    is_creator TINYINT(1) NOT NULL DEFAULT 0,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uq_misa_team_slot (team_id, slot_number),
    CONSTRAINT fk_misa_member_team FOREIGN KEY (team_id) REFERENCES misa_teams(id) ON DELETE CASCADE,
    CONSTRAINT fk_misa_member_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

  `CREATE TABLE IF NOT EXISTS misa_wallet_transactions (
    id INT AUTO_INCREMENT PRIMARY KEY,
    team_id INT NOT NULL,
    member_id INT NULL,
    actor_name VARCHAR(255) NOT NULL,
    tx_type VARCHAR(32) NOT NULL,
    days_delta INT NOT NULL DEFAULT 0,
    amount_etb DOUBLE NOT NULL DEFAULT 0,
    payment_method VARCHAR(64) NULL,
    payment_reference VARCHAR(191) NULL,
    note TEXT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_misa_tx_team FOREIGN KEY (team_id) REFERENCES misa_teams(id) ON DELETE CASCADE,
    CONSTRAINT fk_misa_tx_member FOREIGN KEY (member_id) REFERENCES misa_team_members(id) ON DELETE SET NULL
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

  `CREATE TABLE IF NOT EXISTS misa_orders (
    id INT AUTO_INCREMENT PRIMARY KEY,
    team_id INT NOT NULL,
    order_code VARCHAR(64) NOT NULL UNIQUE,
    day_number INT NOT NULL,
    service_mode VARCHAR(32) NOT NULL,
    items_json MEDIUMTEXT NOT NULL,
    member_count INT NOT NULL DEFAULT 5,
    total_etb DOUBLE NOT NULL DEFAULT 750,
    is_free_reward TINYINT(1) NOT NULL DEFAULT 0,
    delivery_to_name VARCHAR(255) NOT NULL,
    delivery_location VARCHAR(255) NOT NULL,
    status VARCHAR(32) NOT NULL DEFAULT 'preparing',
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_misa_order_team FOREIGN KEY (team_id) REFERENCES misa_teams(id) ON DELETE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

  `CREATE TABLE IF NOT EXISTS delalaw_houses (
    id INT AUTO_INCREMENT PRIMARY KEY,
    listing_code VARCHAR(32) NOT NULL UNIQUE,
    user_id INT NULL,
    listing_type VARCHAR(16) NOT NULL,
    title VARCHAR(255) NOT NULL,
    subcity VARCHAR(128) NOT NULL,
    known_place VARCHAR(255) NOT NULL,
    price_etb DOUBLE NOT NULL,
    bedrooms INT NULL,
    area_sqm INT NULL,
    description TEXT NULL,
    owner_name VARCHAR(255) NULL,
    owner_phone VARCHAR(64) NOT NULL,
    status VARCHAR(32) NOT NULL DEFAULT 'active',
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_delalaw_house_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

  `CREATE TABLE IF NOT EXISTS delalaw_house_inquiries (
    id INT AUTO_INCREMENT PRIMARY KEY,
    inquiry_code VARCHAR(32) NOT NULL UNIQUE,
    house_id INT NULL,
    user_id INT NULL,
    inquiry_type VARCHAR(16) NOT NULL,
    inquirer_name VARCHAR(255) NOT NULL,
    inquirer_phone VARCHAR(64) NOT NULL,
    preferred_subcity VARCHAR(128) NULL,
    max_budget_etb DOUBLE NULL,
    message TEXT NULL,
    status VARCHAR(32) NOT NULL DEFAULT 'new',
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_delalaw_inq_house FOREIGN KEY (house_id) REFERENCES delalaw_houses(id) ON DELETE CASCADE,
    CONSTRAINT fk_delalaw_inq_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

  `CREATE TABLE IF NOT EXISTS delalaw_helpers (
    id INT AUTO_INCREMENT PRIMARY KEY,
    helper_code VARCHAR(32) NOT NULL UNIQUE,
    user_id INT NULL,
    full_name VARCHAR(255) NOT NULL,
    preferred_subcity VARCHAR(128) NOT NULL,
    preferred_place VARCHAR(255) NOT NULL,
    worker_phone VARCHAR(64) NOT NULL,
    min_salary_etb DOUBLE NOT NULL,
    work_arrangement VARCHAR(32) NOT NULL DEFAULT 'flexible',
    skills_note TEXT NULL,
    status VARCHAR(32) NOT NULL DEFAULT 'available',
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_delalaw_helper_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

  `CREATE TABLE IF NOT EXISTS delalaw_hire_requests (
    id INT AUTO_INCREMENT PRIMARY KEY,
    request_code VARCHAR(32) NOT NULL UNIQUE,
    helper_id INT NULL,
    user_id INT NULL,
    employer_name VARCHAR(255) NOT NULL,
    employer_phone VARCHAR(64) NOT NULL,
    work_subcity VARCHAR(128) NOT NULL,
    work_place VARCHAR(255) NOT NULL,
    max_salary_etb DOUBLE NOT NULL,
    notes TEXT NULL,
    status VARCHAR(32) NOT NULL DEFAULT 'open',
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_delalaw_hire_helper FOREIGN KEY (helper_id) REFERENCES delalaw_helpers(id) ON DELETE SET NULL,
    CONSTRAINT fk_delalaw_hire_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
];

async function initMysqlSchema() {
  for (const stmt of MYSQL_SCHEMA_STATEMENTS) {
    await db.exec(stmt);
  }

  const ensureMysqlCol = async (table: string, col: string, definition: string) => {
    const existing = await db.get<{ cnt: number }>(
      `SELECT COUNT(*) AS cnt
       FROM INFORMATION_SCHEMA.COLUMNS
       WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ?`,
      table,
      col
    );
    if (!existing || Number(existing.cnt) === 0) {
      await db.exec(`ALTER TABLE ${table} ADD COLUMN ${col} ${definition}`);
    }
  };

  await ensureMysqlCol('users', 'firebase_uid', 'VARCHAR(191) NULL UNIQUE');
  await ensureMysqlCol('users', 'auth_provider', "VARCHAR(32) NOT NULL DEFAULT 'local'");
  await ensureMysqlCol('users', 'avatar_url', 'TEXT NULL');
  await ensureMysqlCol('users', 'telegram_chat_id', 'VARCHAR(64) NULL');
  await ensureMysqlCol('users', 'telegram_username', 'VARCHAR(128) NULL');
  await ensureMysqlCol('users', 'telegram_link_token', 'VARCHAR(128) NULL');
  await ensureMysqlCol('users', 'telegram_link_expires_at', 'VARCHAR(64) NULL');
  await ensureMysqlCol('service_requests', 'sending_method', "VARCHAR(191) NOT NULL DEFAULT 'Share via Telegram / WhatsApp / Email'");
  await ensureMysqlCol('service_requests', 'receiving_method', "VARCHAR(191) NOT NULL DEFAULT 'Status Update via Phone / Telegram / WhatsApp'");
  await ensureMysqlCol('service_requests', 'attachments_json', 'MEDIUMTEXT NULL');
  await ensureMysqlCol('orders', 'proof_sha256', 'VARCHAR(128) NULL');
  await ensureMysqlCol('orders', 'verified_by_admin_id', 'INT NULL');
  await ensureMysqlCol('orders', 'verified_at', 'DATETIME NULL');
  await ensureMysqlCol('orders', 'verification_note', 'TEXT NULL');
  await ensureMysqlCol('orders', 'rejection_proof_image', 'MEDIUMTEXT NULL');
}

export async function initDatabase() {
  if (db.dialect === 'mysql') {
    await initMysqlSchema();
  } else {
    await initSqliteSchema();
  }

  // Seed default Admin Escrow receiving accounts (Telebirr 0949497301, CBE 1000259612474)
  const insertIgnoreSetting = async (key: string, value: string) => {
    await db.run(
      insertIgnoreSql('platform_settings (`key`, `value`) VALUES (?, ?)'),
      key,
      value
    );
  };

  await insertIgnoreSetting('escrow_telebirr_number', '0949497301');
  await insertIgnoreSetting('escrow_telebirr_name', 'iSaw market Escrow (Telebirr)');
  await insertIgnoreSetting('escrow_cbe_account', '1000259612474');
  await insertIgnoreSetting('escrow_cbe_name', 'iSaw market Escrow (CBE)');

  // Upgrade untouched legacy default labels to iSaw market without altering custom admin edits
  await db.run(
    "UPDATE platform_settings SET `value` = 'iSaw market Escrow (Telebirr)', updated_at = CURRENT_TIMESTAMP WHERE `key` = 'escrow_telebirr_name' AND `value` = 'EthioMarket Escrow (Telebirr)'"
  );
  await db.run(
    "UPDATE platform_settings SET `value` = 'iSaw market Escrow (CBE)', updated_at = CURRENT_TIMESTAMP WHERE `key` = 'escrow_cbe_name' AND `value` = 'EthioMarket Escrow (CBE)'"
  );

  await db.run(
    `UPDATE users
     SET name = 'iSaw market Operations',
         pickup_address = CASE
           WHEN pickup_address = 'EthioMarket Central Hub, Bole Medhanialem' THEN 'iSaw market Central Hub, Bole Medhanialem'
           ELSE pickup_address
         END
     WHERE name = 'EthioMarket Operations'`
  );

  await db.run(
    `UPDATE shops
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
     WHERE shop_name = 'EthioMarket Flagship'`
  );

  await db.run(
    `UPDATE shops
     SET description = 'Verified partner supplier fulfilled via iSaw market Fleet.'
     WHERE description = 'Verified partner storefront fulfilled via EthioMarket Fleet.'`
  );

  await db.run(
    `UPDATE products
     SET supply_ability = '500 units / month'
     WHERE supply_ability IS NULL OR supply_ability = ''`
  );

  // Seed default SMS & Telegram preferences
  await insertIgnoreSetting('sms_enabled', '1');
  await insertIgnoreSetting('sms_admin_phones', '');
  await insertIgnoreSetting('sms_notify_admin_on_order', '1');
  await insertIgnoreSetting('sms_notify_buyer_on_order', '1');
  await insertIgnoreSetting('sms_notify_buyer_on_status', '1');
  await insertIgnoreSetting('sms_notify_seller_on_order', '1');

  await insertIgnoreSetting('telegram_enabled', '1');
  await insertIgnoreSetting('telegram_admin_chat_id', '');
  await insertIgnoreSetting('telegram_notify_admin_orders', '1');
  await insertIgnoreSetting('telegram_notify_buyer_updates', '1');
  await insertIgnoreSetting('telegram_notify_seller_updates', '1');

  // Ensure seeded/existing seller items mark pickup_source = 'seller' when owned by a non-admin seller
  await db.run(
    `UPDATE order_items
     SET pickup_source = 'seller'
     WHERE pickup_source = 'hub'
       AND product_id IN (
         SELECT p.id FROM products p JOIN users u ON p.seller_id = u.id WHERE u.role != 'admin'
       )`
  );

  // Ensure existing local database rows have real hashed passwords and no hardcoded demo OTPs
  const unhashedUsers = await db.all<{ id: number }>(
    `SELECT id FROM users WHERE (password_hash IS NULL OR password_hash = '') AND (auth_provider IS NULL OR auth_provider = 'local')`
  );
  for (const u of unhashedUsers) {
    await db.run(
      `UPDATE users SET password_hash = ?, otp_code = NULL, otp_expiry = NULL WHERE id = ?`,
      hashPassword(crypto.randomBytes(24).toString('hex')),
      u.id
    );
  }

  await seedInitialData();

  // Enforce COD-only restriction: only Admin Flagship items may use 'cod_only'
  await db.run(
    `UPDATE products
     SET delivery_type = 'platform'
     WHERE delivery_type = 'cod_only'
       AND seller_id IN (SELECT id FROM users WHERE role != 'admin')`
  );

  // Backfill shops for any existing seller or admin accounts that do not have a shop row yet
  const legacySellers = await db.all<{
    id: number;
    name: string;
    phone: string;
    role: string;
    region: string | null;
    pickup_address: string | null;
  }>(
    `SELECT u.id, u.name, u.phone, u.role, u.region, u.pickup_address
     FROM users u
     LEFT JOIN shops s ON s.owner_user_id = u.id
     WHERE u.role IN ('seller', 'admin') AND s.id IS NULL`
  );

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

    await db.run(
      insertIgnoreSql(
        `shops (owner_user_id, shop_name, slug, description, category, city, subcity_region, pickup_address, contact_phone, is_verified, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 'active')`
      ),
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
  await db.run(
    `UPDATE products
     SET shop_id = (SELECT s.id FROM shops s WHERE s.owner_user_id = products.seller_id LIMIT 1)
     WHERE shop_id IS NULL
       AND EXISTS (SELECT 1 FROM shops s WHERE s.owner_user_id = products.seller_id)`
  );

  // Backfill default payout details for shops missing them
  await db.run(
    `UPDATE shops
     SET payout_account_number = COALESCE(NULLIF(contact_phone, ''), (SELECT u.phone FROM users u WHERE u.id = shops.owner_user_id LIMIT 1)),
         payout_account_name = COALESCE(NULLIF(payout_account_name, ''), (SELECT u.name FROM users u WHERE u.id = shops.owner_user_id LIMIT 1))
     WHERE payout_account_number IS NULL OR payout_account_number = ''`
  );

  // Backfill seller_payouts for any already-paid third-party order items
  await db.run(
    insertIgnoreSql(
      `seller_payouts (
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
        AND oi.item_status != 'cancelled'`
    )
  );
}

export async function logDeliveryEvent(
  orderItemId: number,
  orderId: number,
  actorRole: string,
  actorName: string,
  eventType: string,
  message: string,
  runner: DbQueryRunner = db
) {
  await runner.run(
    `INSERT INTO delivery_events (order_item_id, order_id, actor_role, actor_name, event_type, message)
     VALUES (?, ?, ?, ?, ?, ?)`,
    orderItemId,
    orderId,
    actorRole,
    actorName,
    eventType,
    message
  );
}

export async function logPaymentAudit(
  params: {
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
  },
  runner: DbQueryRunner = db
) {
  await runner.run(
    `INSERT INTO payment_audit_logs (
       order_id, actor_user_id, actor_name, actor_role, action,
       payment_method, payment_reference, amount_etb, note, ip_address
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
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
  if (!clean || clean.startsWith('google:') || clean.startsWith('firebase:')) return 'Not provided';
  if (clean.length <= 4) return '••••';
  if (clean.length <= 7) return `${clean.slice(0, 2)}•••${clean.slice(-2)}`;
  return `${clean.slice(0, 4)}••••${clean.slice(-2)}`;
}

export async function createNotification(
  userId: number | null | undefined,
  title: string,
  body: string,
  category = 'delivery',
  linkTab?: string,
  runner: DbQueryRunner = db
) {
  if (!userId) return;
  await runner.run(
    `INSERT INTO notifications (user_id, title, body, category, link_tab) VALUES (?, ?, ?, ?, ?)`,
    userId,
    title,
    body,
    category,
    linkTab || null
  );
}

export async function notifyAdmins(
  title: string,
  body: string,
  category = 'alert',
  linkTab = 'admin',
  runner: DbQueryRunner = db
) {
  const admins = await runner.all<{ id: number }>(`SELECT id FROM users WHERE role = 'admin'`);
  for (const a of admins) {
    await createNotification(a.id, title, body, category, linkTab, runner);
  }
}

export async function autoAssignAgent(
  deliveryRegion: 'INSIDE_ADDIS' | 'OUTSIDE_ADDIS',
  exactLocation?: string | null,
  runner: DbQueryRunner = db
): Promise<{ id: number; name: string; phone: string; email: string | null; region: string | null } | null> {
  const normLoc = normalizeSubcity(exactLocation);

  // 1. Exact subcity/city match, online + active, least busy
  if (normLoc) {
    const exactMatch = await runner.get<{
      id: number;
      name: string;
      phone: string;
      email: string | null;
      region: string | null;
    }>(
      `SELECT u.id, u.name, u.phone, u.email, u.region
       FROM users u
       LEFT JOIN deliveries d ON d.agent_id = u.id AND d.status NOT IN ('delivered','cancelled')
       WHERE u.role = 'agent'
         AND u.status = 'active'
         AND u.is_online = 1
         AND lower(trim(u.region)) = lower(trim(?))
       GROUP BY u.id, u.name, u.phone, u.email, u.region
       ORDER BY COUNT(d.id) ASC, u.id ASC
       LIMIT 1`,
      normLoc
    );

    if (exactMatch) return exactMatch;
  }

  // 2. Same delivery zone
  const addisSet = Array.from(ADDIS_SUBCITIES).map((s) => s.toLowerCase());
  const candidates = await runner.all<{
    id: number;
    name: string;
    phone: string;
    email: string | null;
    region: string | null;
    load_count: number;
  }>(
    `SELECT u.id, u.name, u.phone, u.email, u.region, COUNT(d.id) AS load_count
     FROM users u
     LEFT JOIN deliveries d ON d.agent_id = u.id AND d.status NOT IN ('delivered','cancelled')
     WHERE u.role = 'agent'
       AND u.status = 'active'
       AND u.is_online = 1
     GROUP BY u.id, u.name, u.phone, u.email, u.region
     ORDER BY load_count ASC, u.id ASC`
  );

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

  return null;
}

export async function checkOrderCompletion(orderId: number, runner: DbQueryRunner = db) {
  const items = await runner.all<{ item_status: string }>(
    `SELECT item_status FROM order_items WHERE order_id = ?`,
    orderId
  );

  if (items.length === 0) return;

  const activeItems = items.filter((i) => i.item_status !== 'cancelled');
  if (activeItems.length === 0) {
    await runner.run(
      `UPDATE orders SET status = 'Cancelled', updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
      orderId
    );
    return;
  }

  const allDelivered = activeItems.every((i) => i.item_status === 'delivered');
  const allShippedOrDelivered = activeItems.every(
    (i) => i.item_status === 'delivered' || i.item_status === 'shipped'
  );

  if (allDelivered) {
    await runner.run(
      `UPDATE orders
       SET status = 'completed',
           payment_status = CASE WHEN payment_method = 'COD' AND payment_status = 'COD' THEN 'Paid' ELSE payment_status END,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = ?`,
      orderId
    );
  } else if (allShippedOrDelivered) {
    await runner.run(
      `UPDATE orders SET status = 'partially_complete', updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
      orderId
    );
  }
}

async function seedInitialData() {
  const count = await db.get<{ cnt: number }>(`SELECT COUNT(*) AS cnt FROM users`);
  if ((count?.cnt || 0) > 0) return;

  const randPass = () => hashPassword(crypto.randomBytes(24).toString('hex'));
  const insertUser = async (
    name: string,
    phone: string,
    email: string,
    role: string,
    region: string,
    pickupAddress: string | null,
    isOnline: number
  ) => {
    const res = await db.run(
      `INSERT INTO users (name, phone, email, password_hash, role, region, pickup_address, is_online, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'active')`,
      name,
      phone,
      email,
      randPass(),
      role,
      region,
      pickupAddress,
      isOnline
    );
    return res.lastInsertRowid;
  };

  await insertUser('iSaw market Operations', '0911000001', 'ops@isawmarket.et', 'admin', 'Bole', 'iSaw market Central Hub, Bole Medhanialem', 1);
  await insertUser('Addis Tech & Home Partner', '0911000002', 'partner@addistech.et', 'seller', 'Kirkos', 'Kirkos, Africa Ave, Tech Plaza 2F Shop #14', 1);
  await insertUser('Verified Customer', '0911000003', 'customer1@isawmarket.et', 'customer', 'Bole', null, 0);
  await insertUser('Yohannes Bekele', '0911000004', 'yohannes@fleet.et', 'agent', 'Bole', null, 1);
  await insertUser('Bereket Tesfaye', '0911000005', 'bereket@fleet.et', 'agent', 'Yeka', null, 1);
  await insertUser('Chaltu Girma', '0911000006', 'chaltu@fleet.et', 'agent', 'Adama', null, 0);

  // 2. Seed Buyer Addresses
  const insertAddr = async (
    userId: number,
    label: string,
    fullName: string,
    phoneNumber: string,
    destType: string,
    city: string,
    subcityRegion: string,
    woreda: string,
    specificAddress: string,
    landmark: string,
    isDefault: number
  ) => {
    await db.run(
      `INSERT INTO addresses (user_id, label, full_name, phone_number, destination_type, city, subcity_region, woreda, specific_address, landmark, is_default)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      userId,
      label,
      fullName,
      phoneNumber,
      destType,
      city,
      subcityRegion,
      woreda,
      specificAddress,
      landmark,
      isDefault
    );
  };
  await insertAddr(3, 'Home — Bole', 'Abebe Kebede', '0911000003', 'addis_ababa', 'Addis Ababa', 'Bole', 'Woreda 03', 'Cameroon St, Morning Star Bldg 4F', 'Near Edna Mall', 1);
  await insertAddr(3, 'Office — Kirkos', 'Abebe Kebede', '0911000003', 'addis_ababa', 'Addis Ababa', 'Kirkos', 'Woreda 08', 'Ras Desta Damtew Rd, Kazanchis Tower', 'Opposite InterContinental', 0);
  await insertAddr(3, 'Warehouse — Adama', 'Abebe Kebede', '0911000003', 'outside_addis', 'Adama', 'Oromia', '', 'Kebele 04 Main Highway Depot', 'Near Ras Hotel Adama', 0);

  // 3. Seed Products
  const insertProd = async (
    sellerId: number,
    nameEn: string,
    nameAm: string,
    descEn: string,
    descAm: string,
    basePrice: number,
    stockQty: number,
    condition: string,
    category: string,
    mainImage: string,
    galleryJson: string,
    deliveryType: string,
    customFee: number | null
  ) => {
    const res = await db.run(
      `INSERT INTO products (seller_id, name_en, name_am, description_en, description_am, base_price, stock_qty, \`condition\`, category, main_image, gallery_images, delivery_type, custom_delivery_fee, is_active)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`,
      sellerId,
      nameEn,
      nameAm,
      descEn,
      descAm,
      basePrice,
      stockQty,
      condition,
      category,
      mainImage,
      galleryJson,
      deliveryType,
      customFee
    );
    return res.lastInsertRowid;
  };

  const p1 = await insertProd(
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
  );

  const p2 = await insertProd(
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
  );

  const p3 = await insertProd(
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
  );

  await insertProd(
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
  );

  await insertProd(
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
  );

  const p6 = await insertProd(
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
  );

  await insertProd(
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
  );

  const p8 = await insertProd(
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
  );

  // Bulk discount tiers
  const insertDisc = async (prodId: number, minQ: number, maxQ: number | null, pct: number) => {
    await db.run(
      `INSERT INTO product_bulk_discounts (product_id, min_qty, max_qty, discount_percent) VALUES (?, ?, ?, ?)`,
      prodId,
      minQ,
      maxQ,
      pct
    );
  };
  await insertDisc(p3, 3, 9, 8);
  await insertDisc(p3, 10, null, 15);
  await insertDisc(p6, 2, 4, 10);
  await insertDisc(p6, 5, null, 18);
  await insertDisc(p8, 2, null, 6);
  await insertDisc(p1, 2, null, 5);

  // 4. Seed Realistic Orders
  const insertOrder = async (...args: unknown[]) => {
    await db.run(
      `INSERT INTO orders (id, user_id, address_id, items_total, delivery_total, total_amount, payment_method, payment_status, payment_reference, proof_image, status, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      ...args
    );
  };
  const insertOrderItem = async (...args: unknown[]) => {
    await db.run(
      `INSERT INTO order_items (id, order_id, product_id, quantity, unit_price, discount_percent, price_at_purchase, delivery_handler, delivery_fee, delivery_region, item_status, secret_code, buyer_accepted, tracking_number, carrier_name, estimated_days, shipped_at, delivered_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      ...args
    );
  };
  const insertDelivery = async (...args: unknown[]) => {
    await db.run(
      `INSERT INTO deliveries (order_item_id, agent_id, delivery_fee, status, agent_submitted_code, failed_code_attempts, assigned_at, picked_up_at, on_the_way_at, approved_at, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      ...args
    );
  };

  await insertOrder(101, 3, 1, 7050, 50, 7100, 'COD', 'COD', null, null, 'Approved', '2026-11-13 09:15:00');
  await insertOrderItem(1001, 101, p3, 1, 5400, 0, 5400, 'platform', 50, 'INSIDE_ADDIS', 'on_the_way', 'K8M4P2', 1, null, null, null, null, null);
  await insertDelivery(1001, 4, 50, 'on_the_way', null, 0, '2026-11-13 09:15:10', '2026-11-13 10:05:00', '2026-11-13 11:20:00', null, '2026-11-13 09:15:10');
  await logDeliveryEvent(1001, 101, 'system', 'iSaw market Dispatch', 'auto_assigned', 'Auto-assigned to Yohannes Bekele (Bole zone)');
  await logDeliveryEvent(1001, 101, 'agent', 'Yohannes Bekele', 'picked_up', 'Package collected from iSaw market Bole Hub');
  await logDeliveryEvent(1001, 101, 'agent', 'Yohannes Bekele', 'on_the_way', 'Agent is en route to Cameroon St, Morning Star Bldg');
  await logDeliveryEvent(1001, 101, 'customer', 'Abebe Kebede', 'buyer_accepted', 'Buyer confirmed readiness and generated verification code');

  await insertOrderItem(1002, 101, p6, 1, 1650, 0, 1650, 'seller', 0, 'INSIDE_ADDIS', 'waiting_seller_shipment', null, 0, null, null, null, null, null);
  await db.run(`UPDATE order_items SET pickup_source = 'seller' WHERE id = 1002`);
  await logDeliveryEvent(1002, 101, 'system', 'iSaw market Dispatch', 'created', 'Routed to supplier Addis Tech & Home Partner — pack & request Fleet Pickup (buyer address protected)');

  await insertOrder(102, 3, 2, 68500, 45, 68545, 'CBE', 'Paid', 'FT26050D5LKK', '/assets/aistudio/proof_100_1772404003440_640cd729.webp', 'Approved', '2026-11-12 14:00:00');
  await insertOrderItem(1003, 102, p1, 1, 68500, 0, 68500, 'platform', 45, 'INSIDE_ADDIS', 'pending_approval', 'X9R7T4', 1, null, null, null, null, null);
  await insertDelivery(1003, 5, 45, 'pending_approval', 'X9R7T4', 0, '2026-11-12 14:30:00', '2026-11-12 15:10:00', '2026-11-12 16:00:00', null, '2026-11-12 14:30:00');
  await logDeliveryEvent(1003, 102, 'admin', 'Selamawit Tadesse', 'payment_verified', 'CBE transfer FT26050D5LKK verified');
  await logDeliveryEvent(1003, 102, 'agent', 'Bereket Tesfaye', 'code_submitted', 'Agent submitted buyer code X9R7T4 for final admin sign-off');

  await insertOrder(103, 3, 3, 49500, 150, 49650, 'COD', 'COD', null, null, 'Approved', '2026-11-13 06:30:00');
  await insertOrderItem(1004, 103, p8, 1, 49500, 0, 49500, 'platform', 150, 'OUTSIDE_ADDIS', 'unassigned', null, 0, null, null, null, null, null);
  await insertDelivery(1004, null, 150, 'unassigned', null, 0, null, null, null, null, '2026-11-13 06:30:00');
  await logDeliveryEvent(1004, 103, 'system', 'iSaw market Dispatch', 'unassigned_alert', 'No online agent in Adama — queued for admin assignment');

  await insertOrder(104, 3, 1, 142000, 0, 142000, 'CBE', 'Pending Verification', 'FT26050D5LKK', '/assets/aistudio/proof_100_1772404003440_640cd729.webp', 'Processing', '2026-11-14 02:10:00');
  await insertOrderItem(1005, 104, p2, 1, 142000, 0, 142000, 'platform', 0, 'INSIDE_ADDIS', 'awaiting_payment', null, 0, null, null, null, null, null);
  await logDeliveryEvent(1005, 104, 'customer', 'Abebe Kebede', 'proof_submitted', 'Uploaded CBE receipt FT26050D5LKK — awaiting admin verification before dispatch');

  const seededDelRow = await db.get<{ id: number }>(`SELECT id FROM deliveries WHERE order_item_id = 1001 LIMIT 1`);
  await db.run(
    `INSERT INTO delivery_reports (order_item_id, delivery_id, agent_id, reason, note, resolved)
     VALUES (1001, ?, 4, 'wrong_address', 'Guard at Morning Star gate asked for apartment suite number — waiting on buyer call back.', 0)`,
    seededDelRow?.id ?? null
  );

  await createNotification(1, 'Pending CBE Proof (#104)', 'Abebe Kebede submitted CBE Ref FT26050D5LKK (142,000 ETB) for verification.', 'payment', 'admin');
  await createNotification(1, 'Unassigned Adama Delivery', 'Order #103 (HP EliteBook 830 G7) needs a regional agent assignment.', 'alert', 'admin');
  await createNotification(2, 'New Shipment Waiting', 'Order #101: Foldable Aluminum Ergonomic Laptop Riser is ready to ship.', 'order', 'seller');
  await createNotification(3, 'Delivery On The Way', 'Yohannes Bekele is en route with your Mcdodo Speak A01 Earbuds (Order #101).', 'delivery', 'track');
  await createNotification(4, 'Active Delivery #101', 'Mcdodo Speak A01 AI Translator Earbuds — Buyer accepted, ask for code on arrival.', 'delivery', 'agent');
}

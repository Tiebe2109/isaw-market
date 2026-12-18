import express from 'express';
import path from 'node:path';
import fs from 'node:fs';
import crypto from 'node:crypto';
import { createRequire } from 'node:module';
import multer from 'multer';
import {
  initializeApp as initializeAdminApp,
  getApps as getAdminApps,
  getApp as getAdminApp,
} from 'firebase-admin/app';
import { getAuth as getAdminAuth } from 'firebase-admin/auth';

let firebaseAppletConfig: { projectId?: string } = {};
try {
  const cwdConfigPath = path.join(process.cwd(), 'firebase-applet-config.json');
  if (fs.existsSync(cwdConfigPath)) {
    firebaseAppletConfig = JSON.parse(fs.readFileSync(cwdConfigPath, 'utf8')) as {
      projectId?: string;
    };
  } else if (import.meta.url) {
    const requireFromServer = createRequire(import.meta.url);
    firebaseAppletConfig = requireFromServer('./firebase-applet-config.json') as {
      projectId?: string;
    };
  }
} catch {
  firebaseAppletConfig = {};
}
import {
  db,
  isMysql,
  toDbTimestamp,
  insertIgnoreSql,
  upsertPlatformSetting,
  initDatabase,
  ADDIS_SUBCITIES,
  REGIONAL_CITIES,
  SUBCITY_FEES,
  CITY_FEES,
  isAddisAddress,
  calcDeliveryFee,
  calcDiscountedUnitPrice,
  generateSecretCode,
  logDeliveryEvent,
  logPaymentAudit,
  maskPhone,
  createNotification,
  notifyAdmins,
  autoAssignAgent,
  checkOrderCompletion,
  hashPassword,
  verifyPassword,
  slugifyShopName,
  type BulkDiscountTier,
  type DbQueryRunner,
} from './server/db.ts';
import { generateSqlDump, generateMySqlDump } from './server/export.ts';
import {
  runMarketplaceChat,
  runProductSearchResearch,
  draftProductListing,
  GeminiApiError,
  type ChatRolePreset,
  type ChatTurnInput,
} from './server/gemini.ts';
import {
  getSmsConfig,
  dispatchSms,
  retrySmsLog,
  sendOrderPlacedSmsAlerts,
  sendOrderMilestoneSms,
  sendBulkBroadcastSms,
  normalizeLocalEthiopianPhone,
  toEthiopianE164,
} from './server/sms.ts';
import {
  getTelegramConfig,
  resolveBotUsername,
  sendTelegramMessage,
  notifyTelegramAdmins,
  notifyTelegramUser,
  sendOrderPlacedTelegramAlerts,
  sendOrderMilestoneTelegram,
  generateTelegramLinkForUser,
  processTelegramUpdate,
  startTelegramPolling,
} from './server/telegram.ts';

export const app = express();
const PORT = Number(process.env.PORT) || 3000;
const isServerless = Boolean(process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME);
const writableRoot = isServerless ? path.join('/tmp', 'isawmarket') : process.cwd();

function ensureWritableDir(dirPath: string, mode?: number) {
  try {
    if (!fs.existsSync(dirPath)) {
      fs.mkdirSync(dirPath, mode ? { recursive: true, mode } : { recursive: true });
    }
  } catch {
    // Ignore read-only directory failures during module evaluation
  }
}

function resolveAuthSecret(): string {
  if (process.env.AUTH_SECRET) return process.env.AUTH_SECRET;
  const secretPath = path.join(writableRoot, 'data', '.auth_secret');
  try {
    if (fs.existsSync(secretPath)) {
      const existing = fs.readFileSync(secretPath, 'utf8').trim();
      if (existing.length >= 32) return existing;
    }
    fs.mkdirSync(path.dirname(secretPath), { recursive: true });
    const generated = crypto.randomBytes(32).toString('hex');
    fs.writeFileSync(secretPath, generated, { mode: 0o600 });
    return generated;
  } catch {
    return crypto.randomBytes(32).toString('hex');
  }
}

const AUTH_SECRET = resolveAuthSecret();

function getFirebaseAdminAuth() {
  try {
    const projectId = (firebaseAppletConfig as { projectId?: string })?.projectId?.trim();
    if (!projectId || projectId === 'remixed-project-id') return null;
    const adminApp = getAdminApps().length
      ? getAdminApp()
      : initializeAdminApp({ projectId });
    return getAdminAuth(adminApp);
  } catch {
    return null;
  }
}

const uploadDir = isServerless
  ? path.join(writableRoot, 'uploads')
  : path.join(process.cwd(), 'public', 'uploads');
ensureWritableDir(uploadDir);

const privateProofsDir = path.join(writableRoot, 'data', 'private_proofs');
ensureWritableDir(privateProofsDir, 0o700);

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadDir),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase() || '.webp';
    const safeExt = ['.png', '.jpg', '.jpeg', '.webp', '.gif'].includes(ext) ? ext : '.webp';
    cb(null, `upload_${Date.now()}_${Math.round(Math.random() * 1e6)}${safeExt}`);
  },
});
const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 },
});

const proofUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const okMime = ['image/png', 'image/jpeg', 'image/jpg', 'image/webp', 'image/gif'].includes(
      (file.mimetype || '').toLowerCase()
    );
    if (!okMime) {
      cb(new Error('Payment receipt must be a PNG, JPG, WEBP, or GIF image.'));
      return;
    }
    cb(null, true);
  },
});

const serviceDocsDir = path.join(writableRoot, 'private_uploads', 'service_docs');
ensureWritableDir(serviceDocsDir, 0o700);

const serviceDocUpload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, serviceDocsDir),
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname || '').toLowerCase();
      const safeExt = ['.pdf', '.jpg', '.jpeg', '.png', '.docx'].includes(ext) ? ext : '.bin';
      cb(null, `srvdoc_${Date.now()}_${Math.round(Math.random() * 1e6)}${safeExt}`);
    },
  }),
  limits: { fileSize: 10 * 1024 * 1024, files: 5 },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    const okExt = ['.pdf', '.jpg', '.jpeg', '.png', '.docx'].includes(ext);
    if (!okExt) {
      cb(new Error('Files must be PDF, JPG, PNG, or DOCX format.'));
      return;
    }
    cb(null, true);
  },
});

function detectSafeImageMime(buf: Buffer): { mime: string; ext: string } | null {
  if (!buf || buf.length < 12) return null;
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) {
    return { mime: 'image/png', ext: '.png' };
  }
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return { mime: 'image/jpeg', ext: '.jpg' };
  }
  if (
    buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buf.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return { mime: 'image/webp', ext: '.webp' };
  }
  const head6 = buf.subarray(0, 6).toString('ascii');
  if (head6 === 'GIF87a' || head6 === 'GIF89a') {
    return { mime: 'image/gif', ext: '.gif' };
  }
  return null;
}

const rateLimitBuckets = new Map<string, number[]>();
function checkRateLimit(bucket: string, key: string | number, maxHits: number, windowMs: number): boolean {
  const fullKey = `${bucket}:${key}`;
  const now = Date.now();
  const hits = (rateLimitBuckets.get(fullKey) || []).filter((t) => now - t < windowMs);
  if (hits.length >= maxHits) {
    rateLimitBuckets.set(fullKey, hits);
    return false;
  }
  hits.push(now);
  rateLimitBuckets.set(fullKey, hits);
  return true;
}

function getClientIp(req: express.Request): string {
  const fwd = req.headers['x-forwarded-for'];
  if (typeof fwd === 'string' && fwd.trim()) {
    return fwd.split(',')[0].trim().slice(0, 64);
  }
  return (req.ip || req.socket.remoteAddress || '').slice(0, 64);
}

app.use(express.json({ limit: '10mb' }));
app.use('/uploads', express.static(uploadDir));
app.use('/assets', express.static(path.join(process.cwd(), 'public', 'assets')));

// --- Lightweight Signed Token Helpers (HMAC-SHA256) ---
interface AuthPayload {
  id: number;
  role: 'customer' | 'seller' | 'agent' | 'admin';
  exp: number;
}

function signToken(payload: Omit<AuthPayload, 'exp'>): string {
  const full: AuthPayload = { ...payload, exp: Date.now() + 7 * 24 * 3600 * 1000 };
  const body = Buffer.from(JSON.stringify(full)).toString('base64url');
  const sig = crypto.createHmac('sha256', AUTH_SECRET).update(body).digest('base64url');
  return `${body}.${sig}`;
}

function verifyToken(token: string): AuthPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [body, sig] = parts;
  const expected = crypto.createHmac('sha256', AUTH_SECRET).update(body).digest('base64url');
  if (sig !== expected) return null;
  try {
    const parsed = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as AuthPayload;
    if (!parsed.exp || parsed.exp < Date.now()) return null;
    return parsed;
  } catch {
    return null;
  }
}

interface AuthedRequest extends express.Request {
  user?: {
    id: number;
    name: string;
    phone: string;
    email: string | null;
    role: 'customer' | 'seller' | 'agent' | 'admin';
    region: string | null;
    pickup_address: string | null;
    is_online: number;
    status: string;
    auth_provider?: string | null;
    avatar_url?: string | null;
  };
}

async function authenticateToken(req: AuthedRequest, res: express.Response, next: express.NextFunction) {
  try {
    const authHeader = req.headers.authorization;
    const token = authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : null;
    if (!token) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    const decoded = verifyToken(token);
    if (!decoded) {
      res.status(401).json({ error: 'Invalid or expired session.' });
      return;
    }
    const user = await db.get<AuthedRequest['user']>(
      `SELECT id, name, phone, email, role, region, pickup_address, is_online, status, auth_provider, avatar_url
       FROM users WHERE id = ?`,
      decoded.id
    );
    if (!user) {
      res.status(401).json({ error: 'Account not found.' });
      return;
    }
    if (user.status === 'suspended' || user.status === 'inactive') {
      res.status(403).json({ error: `Account is ${user.status}.` });
      return;
    }
    req.user = user;
    next();
  } catch (err) {
    next(err);
  }
}

function requireRole(...roles: Array<'customer' | 'seller' | 'agent' | 'admin'>) {
  return (req: AuthedRequest, res: express.Response, next: express.NextFunction) => {
    if (!req.user || !roles.includes(req.user.role)) {
      res.status(403).json({ error: 'Access denied for your account role.' });
      return;
    }
    next();
  };
}

async function getUserShop(userId: number, runner: DbQueryRunner = db) {
  return runner.get<{
    id: number;
    owner_user_id: number;
    shop_name: string;
    slug: string;
    description: string | null;
    category: string;
    city: string;
    subcity_region: string | null;
    pickup_address: string;
    contact_phone: string | null;
    logo_url: string | null;
    payout_method: string | null;
    payout_account_number: string | null;
    payout_account_name: string | null;
    is_verified: number;
    status: string;
    moderation_note: string | null;
    moderated_by_admin_id: number | null;
    moderated_at: string | null;
    created_at: string;
  }>(`SELECT * FROM shops WHERE owner_user_id = ?`, userId);
}

async function getEscrowAccounts(runner: DbQueryRunner = db) {
  const rows = await runner.all<{ key: string; value: string }>(
    `SELECT \`key\`, \`value\` FROM platform_settings
     WHERE \`key\` IN ('escrow_telebirr_number', 'escrow_telebirr_name', 'escrow_cbe_account', 'escrow_cbe_name', 'escrow_fee_percent')`
  );
  const map = new Map(rows.map((r) => [r.key, r.value]));
  const rawFee = Number(map.get('escrow_fee_percent') ?? '0');
  const platformFeePercent = Number.isFinite(rawFee) && rawFee >= 0 && rawFee <= 25 ? Math.round(rawFee * 100) / 100 : 0;
  return {
    telebirr_number: map.get('escrow_telebirr_number') || '0949497301',
    telebirr_name: map.get('escrow_telebirr_name') || 'iSaw market Escrow (Telebirr)',
    cbe_account: map.get('escrow_cbe_account') || '1000259612474',
    cbe_name: map.get('escrow_cbe_name') || 'iSaw market Escrow (CBE)',
    platform_fee_percent: platformFeePercent,
  };
}

function normalizeEthiopianPhone(raw?: string | null): string {
  const cleaned = (raw || '').replace(/[\s()-]+/g, '').trim();
  if (!cleaned) return '';
  if (cleaned.startsWith('+251') && cleaned.length === 13) {
    return '0' + cleaned.slice(4);
  }
  if (cleaned.startsWith('251') && cleaned.length === 12) {
    return '0' + cleaned.slice(3);
  }
  if (/^[97]\d{8}$/.test(cleaned)) {
    return '0' + cleaned;
  }
  return cleaned;
}

function validatePayoutDestination(
  method?: string | null,
  accountNumber?: string | null,
  accountName?: string | null
): { error?: string; method: 'Telebirr' | 'CBE'; accountNumber: string; accountName: string } {
  const cleanMethod = method === 'CBE' ? 'CBE' : method === 'Telebirr' ? 'Telebirr' : null;
  if (!cleanMethod) {
    return { error: 'Payout method must be Telebirr or CBE.', method: 'Telebirr', accountNumber: '', accountName: '' };
  }
  const rawAcct = (accountNumber || '').replace(/[\s-]+/g, '').trim();
  const cleanAcct = cleanMethod === 'Telebirr' ? normalizeEthiopianPhone(rawAcct) : rawAcct;
  if (cleanMethod === 'Telebirr' && !/^(09|07)\d{8}$/.test(cleanAcct)) {
    return {
      error: 'Telebirr payout number must be 10 digits starting with 09 or 07.',
      method: cleanMethod,
      accountNumber: cleanAcct,
      accountName: '',
    };
  }
  if (cleanMethod === 'CBE' && !/^\d{10,16}$/.test(cleanAcct)) {
    return {
      error: 'CBE account number must be 10 to 16 digits.',
      method: cleanMethod,
      accountNumber: cleanAcct,
      accountName: '',
    };
  }
  const cleanName = (accountName || '').trim();
  if (cleanName.length < 2) {
    return {
      error: 'Account holder full name is required.',
      method: cleanMethod,
      accountNumber: cleanAcct,
      accountName: cleanName,
    };
  }
  return { method: cleanMethod, accountNumber: cleanAcct, accountName: cleanName };
}

async function hasSellerAccess(user: NonNullable<AuthedRequest['user']>): Promise<boolean> {
  if (user.role === 'admin') return true;
  if (user.role === 'seller' || user.role === 'customer') {
    const shop = await getUserShop(user.id);
    if (user.role === 'seller') {
      return !shop || shop.status !== 'suspended';
    }
    return !!shop && shop.status !== 'suspended';
  }
  return false;
}

async function requireSellerAccess(req: AuthedRequest, res: express.Response, next: express.NextFunction) {
  try {
    if (!req.user || !(await hasSellerAccess(req.user))) {
      const shop = req.user ? await getUserShop(req.user.id) : undefined;
      if (shop && shop.status === 'suspended') {
        res.status(403).json({
          error: shop.moderation_note
            ? `Your shop is suspended by moderation: ${shop.moderation_note}`
            : 'Your shop is currently suspended by Operations Admin.',
        });
        return;
      }
      res.status(403).json({ error: 'Create your shop in Seller Hub first to manage listings and orders.' });
      return;
    }
    next();
  } catch (err) {
    next(err);
  }
}

function isSafeImageUrl(raw?: string | null): boolean {
  if (!raw) return true;
  const val = raw.trim();
  if (!val) return true;
  if (val.startsWith('/uploads/') || val.startsWith('/assets/')) return true;
  try {
    const parsed = new URL(val);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function normalizeTikTokUrl(raw?: string | null): { valid: boolean; value: string | null } {
  if (raw == null) return { valid: true, value: null };
  const trimmed = String(raw).trim();
  if (!trimmed) return { valid: true, value: null };
  if (trimmed.length > 500) return { valid: false, value: null };
  const withProto = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(withProto);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return { valid: false, value: null };
    }
    const host = parsed.hostname.toLowerCase();
    const isTikTok = host === 'tiktok.com' || host.endsWith('.tiktok.com');
    if (!isTikTok) return { valid: false, value: null };
    parsed.protocol = 'https:';
    return { valid: true, value: parsed.toString() };
  } catch {
    return { valid: false, value: null };
  }
}

async function getProductDiscounts(productId: number): Promise<BulkDiscountTier[]> {
  return db.all<BulkDiscountTier>(
    `SELECT id, min_qty, max_qty, discount_percent FROM product_bulk_discounts WHERE product_id = ? ORDER BY min_qty ASC`,
    productId
  );
}

function parseGallery(raw: string | null): string[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

// ============================================================================
// REAL-TIME SERVER-SENT EVENTS (SSE) BUS
// ============================================================================

interface SseClient {
  id: number;
  userId: number;
  role: 'customer' | 'seller' | 'agent' | 'admin';
  res: express.Response;
}

const sseClients = new Set<SseClient>();
let nextSseClientId = 1;

function broadcastRealtime(
  eventType: string,
  payload: Record<string, unknown> = {},
  target?: { userIds?: number[]; roles?: Array<'customer' | 'seller' | 'agent' | 'admin'> }
) {
  const data = JSON.stringify({ ...payload, ts: Date.now() });
  const frame = `event: ${eventType}\ndata: ${data}\n\n`;
  for (const client of sseClients) {
    if (target) {
      const matchUser = target.userIds?.includes(client.userId);
      const matchRole = target.roles?.includes(client.role);
      if (!matchUser && !matchRole) continue;
    }
    try {
      client.res.write(frame);
    } catch {
      sseClients.delete(client);
    }
  }
}

app.get('/api/events/stream', (req, res) => {
  const tokenParam = typeof req.query.token === 'string' ? req.query.token : '';
  const headerAuth = req.headers.authorization?.startsWith('Bearer ')
    ? req.headers.authorization.slice(7)
    : '';
  const decoded = verifyToken(tokenParam || headerAuth);
  if (!decoded) {
    res.status(401).json({ error: 'Authentication required for live stream.' });
    return;
  }

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();

  const client: SseClient = {
    id: nextSseClientId++,
    userId: decoded.id,
    role: decoded.role,
    res,
  };
  sseClients.add(client);
  res.write(`event: connected\ndata: ${JSON.stringify({ userId: decoded.id, role: decoded.role })}\n\n`);

  const heartbeat = setInterval(() => {
    try {
      res.write(`: ping ${Date.now()}\n\n`);
    } catch {
      clearInterval(heartbeat);
      sseClients.delete(client);
    }
  }, 25000);

  req.on('close', () => {
    clearInterval(heartbeat);
    sseClients.delete(client);
  });
});

app.get('/api/health', async (_req, res) => {
  try {
    await db.get('SELECT 1 AS ok');
    res.json({
      ok: true,
      db: isMysql ? 'mysql' : 'sqlite',
      firebaseAuthReady: Boolean(getFirebaseAdminAuth()),
      runtime: isServerless ? 'vercel-serverless' : 'node-server',
    });
  } catch (err) {
    res.status(500).json({
      ok: false,
      db: isMysql ? 'mysql' : 'sqlite',
      error: err instanceof Error ? err.message : 'Database connection check failed.',
    });
  }
});

// ============================================================================
// AUTH & REAL USER CREDENTIALS
// ============================================================================

app.post('/api/auth/register', async (req, res) => {
  const { name, phone, email, password, role, region, pickup_address } = req.body as {
    name?: string;
    phone?: string;
    email?: string;
    password?: string;
    role?: string;
    region?: string;
    pickup_address?: string;
  };

  if (!name?.trim() || name.trim().length < 2) {
    res.status(400).json({ error: 'Full name (at least 2 characters) is required.' });
    return;
  }
  const cleanPhone = (phone || '').trim();
  if (!/^(09|07)\d{8}$/.test(cleanPhone)) {
    res.status(400).json({ error: 'Phone must be 10 digits starting with 09 or 07.' });
    return;
  }
  const cleanEmail = email?.trim() ? email.trim().toLowerCase() : null;
  if (cleanEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    res.status(400).json({ error: 'Enter a valid email address.' });
    return;
  }
  if (!password || password.length < 6) {
    res.status(400).json({ error: 'Password must be at least 6 characters.' });
    return;
  }

  if (role === 'admin') {
    res.status(403).json({ error: 'Operations Admin accounts cannot be created via public registration.' });
    return;
  }

  const safeRole: 'customer' | 'seller' | 'agent' =
    role === 'seller' || role === 'agent' ? role : 'customer';

  const existingPhone = await db.get(`SELECT id FROM users WHERE phone = ?`, cleanPhone);
  if (existingPhone) {
    res.status(409).json({ error: 'An account with this phone number already exists. Please sign in.' });
    return;
  }
  if (cleanEmail) {
    const existingEmail = await db.get(
      `SELECT id FROM users WHERE lower(email) = lower(?)`,
      cleanEmail
    );
    if (existingEmail) {
      res.status(409).json({ error: 'An account with this email already exists. Please sign in.' });
      return;
    }
  }

  const passwordHash = hashPassword(password);
  const resolvedRegion = region?.trim() || (safeRole === 'agent' ? 'Bole' : null);
  const resolvedPickup =
    safeRole === 'seller' ? pickup_address?.trim() || null : null;

  const result = await db.run(
    `INSERT INTO users (name, phone, email, password_hash, role, region, pickup_address, is_online, status)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'active')`,
    name.trim(),
    cleanPhone,
    cleanEmail,
    passwordHash,
    safeRole,
    resolvedRegion,
    resolvedPickup,
    safeRole === 'agent' ? 1 : 0
  );

  const userRow = (await db.get<NonNullable<AuthedRequest['user']>>(
    `SELECT id, name, phone, email, role, region, pickup_address, is_online, status FROM users WHERE id = ?`,
    result.lastInsertRowid
  ))!;

  if (safeRole === 'seller') {
    const shopName = name.trim();
    const slug = `${slugifyShopName(shopName)}-${userRow.id}`;
    await db.run(
      insertIgnoreSql(
        `shops (owner_user_id, shop_name, slug, description, category, city, subcity_region, pickup_address, contact_phone, is_verified, status)
         VALUES (?, ?, ?, ?, 'Electronics', 'Addis Ababa', 'Bole', ?, ?, 1, 'active')`
      ),
      userRow.id,
      shopName,
      slug,
      'Verified wholesale supplier fulfilled by iSaw market Fleet.',
      resolvedPickup || 'Addis Ababa Storefront',
      cleanPhone
    );
  }

  const user = { ...userRow, shop: (await getUserShop(userRow.id)) || null };
  const token = signToken({ id: user.id, role: user.role });
  res.json({ success: true, token, user });
});

app.post('/api/auth/login', async (req, res) => {
  const { identifier, email, phone, password } = req.body as {
    identifier?: string;
    email?: string;
    phone?: string;
    password?: string;
  };

  const rawId = (identifier || email || phone || '').trim();
  if (!rawId || !password) {
    res.status(400).json({ error: 'Phone or email and password are required.' });
    return;
  }

  const row = await db.get<NonNullable<AuthedRequest['user']> & { password_hash: string | null }>(
    `SELECT id, name, phone, email, password_hash, role, region, pickup_address, is_online, status, auth_provider, avatar_url
     FROM users
     WHERE phone = ? OR (email IS NOT NULL AND lower(email) = lower(?))`,
    rawId,
    rawId
  );

  if (!row || !verifyPassword(password, row.password_hash)) {
    res.status(401).json({ error: 'Invalid phone/email or password.' });
    return;
  }

  if (row.status === 'suspended' || row.status === 'inactive') {
    res.status(403).json({ error: `Account is ${row.status}. Contact support.` });
    return;
  }

  const token = signToken({ id: row.id, role: row.role });
  const { password_hash: _ph, ...safeUser } = row;
  res.json({ success: true, token, user: { ...safeUser, shop: (await getUserShop(row.id)) || null } });
});

async function handleFirebaseAuth(req: express.Request, res: express.Response) {
  const { idToken, name, phone, role, region, pickup_address } = req.body as {
    idToken?: string;
    name?: string;
    phone?: string;
    role?: string;
    region?: string;
    pickup_address?: string;
  };
  if (!idToken || typeof idToken !== 'string') {
    res.status(400).json({ error: 'Firebase sign-in token is required.' });
    return;
  }

  const adminAuth = getFirebaseAdminAuth();
  if (!adminAuth) {
    res.status(503).json({ error: 'Firebase authentication is not configured on the server.' });
    return;
  }

  try {
    const decoded = await adminAuth.verifyIdToken(idToken, false);
    const firebaseUid = decoded.uid;
    const signInProvider = decoded.firebase?.sign_in_provider || '';
    const authProvider: 'google' | 'firebase' =
      signInProvider === 'google.com' ? 'google' : 'firebase';
    const cleanEmail = decoded.email?.trim().toLowerCase() || null;
    const emailVerified = decoded.email_verified === true;
    const bodyName = typeof name === 'string' && name.trim().length >= 2 ? name.trim() : null;
    const displayName =
      (decoded.name && decoded.name.trim().length >= 2 ? decoded.name.trim() : null) ||
      bodyName ||
      (cleanEmail ? cleanEmail.split('@')[0] : 'iSaw market Buyer');
    const avatarUrl =
      decoded.picture && isSafeImageUrl(decoded.picture) ? decoded.picture.trim() : null;

    let userRow = await db.get<AuthedRequest['user']>(
      `SELECT id, name, phone, email, role, region, pickup_address, is_online, status, auth_provider, avatar_url
       FROM users WHERE firebase_uid = ?`,
      firebaseUid
    );

    let isNewUser = false;

    if (!userRow && cleanEmail) {
      const existingByEmail = await db.get<
        NonNullable<AuthedRequest['user']> & { firebase_uid?: string | null }
      >(
        `SELECT id, name, phone, email, role, region, pickup_address, is_online, status, auth_provider, avatar_url, firebase_uid
         FROM users WHERE email IS NOT NULL AND lower(email) = lower(?)`,
        cleanEmail
      );
      if (existingByEmail) {
        if (!emailVerified && existingByEmail.firebase_uid !== firebaseUid) {
          res.status(409).json({
            error:
              'An account with this email already exists. Please sign in with your existing password or verify your email first.',
          });
          return;
        }
        userRow = existingByEmail;
      }
    }

    if (userRow) {
      if (userRow.status === 'suspended' || userRow.status === 'inactive') {
        res.status(403).json({ error: `Account is ${userRow.status}. Contact support.` });
        return;
      }
      await db.run(
        `UPDATE users
         SET firebase_uid = COALESCE(firebase_uid, ?),
             email = COALESCE(email, ?),
             avatar_url = COALESCE(?, avatar_url)
         WHERE id = ?`,
        firebaseUid,
        cleanEmail,
        avatarUrl,
        userRow.id
      );
      userRow = await db.get<AuthedRequest['user']>(
        `SELECT id, name, phone, email, role, region, pickup_address, is_online, status, auth_provider, avatar_url
         FROM users WHERE id = ?`,
        userRow.id
      );
    } else {
      isNewUser = true;
      const cleanPhone = typeof phone === 'string' ? normalizeEthiopianPhone(phone.trim()) : '';
      if (cleanPhone && !/^(09|07)\d{8}$/.test(cleanPhone)) {
        res.status(400).json({ error: 'Phone must be 10 digits starting with 09 or 07.' });
        return;
      }
      if (cleanPhone) {
        const phoneInUse = await db.get(`SELECT id FROM users WHERE phone = ?`, cleanPhone);
        if (phoneInUse) {
          res.status(409).json({ error: 'An account with this phone number already exists. Please sign in.' });
          return;
        }
      }
      const safeRole: 'customer' | 'seller' | 'agent' =
        role === 'seller' || role === 'agent' ? role : 'customer';
      const resolvedRegion = region?.trim() || (safeRole === 'agent' ? 'Bole' : null);
      const resolvedPickup = safeRole === 'seller' ? pickup_address?.trim() || null : null;
      const storedPhone = cleanPhone || `${authProvider}:${firebaseUid}`;

      const insert = await db.run(
        `INSERT INTO users (name, phone, email, password_hash, role, region, pickup_address, is_online, status, firebase_uid, auth_provider, avatar_url)
         VALUES (?, ?, ?, NULL, ?, ?, ?, ?, 'active', ?, ?, ?)`,
        displayName,
        storedPhone,
        cleanEmail,
        safeRole,
        resolvedRegion,
        resolvedPickup,
        safeRole === 'agent' ? 1 : 0,
        firebaseUid,
        authProvider,
        avatarUrl
      );
      userRow = await db.get<AuthedRequest['user']>(
        `SELECT id, name, phone, email, role, region, pickup_address, is_online, status, auth_provider, avatar_url
         FROM users WHERE id = ?`,
        insert.lastInsertRowid
      );

      if (safeRole === 'seller' && userRow) {
        const shopName = displayName;
        const slug = `${slugifyShopName(shopName)}-${userRow.id}`;
        await db.run(
          insertIgnoreSql(
            `shops (owner_user_id, shop_name, slug, description, category, city, subcity_region, pickup_address, contact_phone, is_verified, status)
             VALUES (?, ?, ?, ?, 'Electronics', 'Addis Ababa', 'Bole', ?, ?, 1, 'active')`
          ),
          userRow.id,
          shopName,
          slug,
          'Verified wholesale supplier fulfilled by iSaw market Fleet.',
          resolvedPickup || 'Addis Ababa Storefront',
          storedPhone
        );
      }
    }

    const addressCountRow = await db.get<{ cnt: number }>(
      `SELECT COUNT(*) AS cnt FROM addresses WHERE user_id = ?`,
      userRow!.id
    );
    const addressCount = Number(addressCountRow?.cnt || 0);

    const token = signToken({ id: userRow!.id, role: userRow!.role });
    res.json({
      success: true,
      token,
      user: { ...userRow!, shop: (await getUserShop(userRow!.id)) || null },
      is_new_user: isNewUser,
      needs_destination: addressCount === 0,
      addresses_count: addressCount,
    });
  } catch {
    res.status(401).json({ error: 'Invalid or expired Firebase sign-in token.' });
  }
}

app.post('/api/auth/google', handleFirebaseAuth);
app.post('/api/auth/firebase', handleFirebaseAuth);

app.patch('/api/auth/profile', authenticateToken, async (req: AuthedRequest, res) => {
  const { name, email, phone, region, pickup_address, current_password, new_password } = req.body as {
    name?: string;
    email?: string;
    phone?: string;
    region?: string;
    pickup_address?: string;
    current_password?: string;
    new_password?: string;
  };

  const currentRow = (await db.get<{
    id: number;
    name: string;
    phone: string;
    email: string | null;
    region: string | null;
    pickup_address: string | null;
    role: string;
    password_hash: string | null;
    auth_provider: string | null;
  }>(
    `SELECT id, name, phone, email, region, pickup_address, role, password_hash, auth_provider FROM users WHERE id = ?`,
    req.user!.id
  ))!;

  const nextName = name?.trim() ? name.trim() : currentRow.name;
  if (nextName.length < 2) {
    res.status(400).json({ error: 'Full name must be at least 2 characters.' });
    return;
  }

  let nextPhone = currentRow.phone;
  if (phone !== undefined && phone.trim() !== '') {
    const normalizedPhone = normalizeEthiopianPhone(phone);
    if (!/^(09|07)\d{8}$/.test(normalizedPhone)) {
      res.status(400).json({ error: 'Phone number must be 10 digits starting with 09 or 07.' });
      return;
    }
    const conflict = await db.get(
      `SELECT id FROM users WHERE phone = ? AND id != ?`,
      normalizedPhone,
      req.user!.id
    );
    if (conflict) {
      res.status(409).json({ error: 'Phone number is already linked to another account.' });
      return;
    }
    nextPhone = normalizedPhone;
  }

  let nextEmail = currentRow.email;
  if (email !== undefined) {
    const cleaned = email.trim().toLowerCase();
    if (cleaned && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleaned)) {
      res.status(400).json({ error: 'Enter a valid email address.' });
      return;
    }
    if (cleaned) {
      const conflict = await db.get(
        `SELECT id FROM users WHERE lower(email) = lower(?) AND id != ?`,
        cleaned,
        req.user!.id
      );
      if (conflict) {
        res.status(409).json({ error: 'Email is already in use by another account.' });
        return;
      }
    }
    nextEmail = cleaned || null;
  }

  let nextPasswordHash = currentRow.password_hash;
  if (new_password && new_password.length > 0) {
    const needsCurrentPassword = Boolean(currentRow.password_hash);
    if (needsCurrentPassword && (!current_password || !verifyPassword(current_password, currentRow.password_hash))) {
      res.status(401).json({ error: 'Current password is incorrect.' });
      return;
    }
    if (new_password.length < 6) {
      res.status(400).json({ error: 'New password must be at least 6 characters.' });
      return;
    }
    nextPasswordHash = hashPassword(new_password);
  }

  const nextRegion =
    region !== undefined && currentRow.role === 'agent'
      ? region.trim() || null
      : currentRow.region;
  const nextPickupAddress =
    pickup_address !== undefined && (currentRow.role === 'seller' || currentRow.role === 'admin')
      ? pickup_address.trim() || null
      : currentRow.pickup_address;

  await db.run(
    `UPDATE users SET name = ?, phone = ?, email = ?, region = ?, pickup_address = ?, password_hash = ? WHERE id = ?`,
    nextName,
    nextPhone,
    nextEmail,
    nextRegion,
    nextPickupAddress,
    nextPasswordHash,
    req.user!.id
  );

  const updated = (await db.get<NonNullable<AuthedRequest['user']>>(
    `SELECT id, name, phone, email, role, region, pickup_address, is_online, status, auth_provider, avatar_url
     FROM users WHERE id = ?`,
    req.user!.id
  ))!;

  res.json({ success: true, user: { ...updated, shop: (await getUserShop(updated.id)) || null } });
});

app.get('/api/auth/me', authenticateToken, async (req: AuthedRequest, res) => {
  res.json({ user: { ...req.user!, shop: (await getUserShop(req.user!.id)) || null } });
});

// ============================================================================
// ADMIN ESCROW RECEIVING ACCOUNTS (TELEBIRR & CBE)
// ============================================================================

app.get('/api/escrow/accounts', async (_req, res) => {
  res.json(await getEscrowAccounts());
});

app.patch('/api/admin/escrow/accounts', authenticateToken, requireRole('admin'), async (req: AuthedRequest, res) => {
  const { telebirr_number, telebirr_name, cbe_account, cbe_name, platform_fee_percent } = req.body as {
    telebirr_number?: string;
    telebirr_name?: string;
    cbe_account?: string;
    cbe_name?: string;
    platform_fee_percent?: number;
  };

  const cleanTelebirr = (telebirr_number || '').replace(/[\s-]+/g, '').trim();
  const cleanCbe = (cbe_account || '').replace(/[\s-]+/g, '').trim();

  if (!/^(09|07)\d{8}$/.test(cleanTelebirr)) {
    res.status(400).json({ error: 'Admin Escrow Telebirr number must be 10 digits starting with 09 or 07.' });
    return;
  }
  if (!/^\d{10,16}$/.test(cleanCbe)) {
    res.status(400).json({ error: 'Admin Escrow CBE account must be 10 to 16 digits.' });
    return;
  }

  let nextFeePct: number | null = null;
  if (platform_fee_percent !== undefined) {
    const parsedFee = Number(platform_fee_percent);
    if (!Number.isFinite(parsedFee) || parsedFee < 0 || parsedFee > 25) {
      res.status(400).json({ error: 'Platform escrow commission must be between 0% and 25%.' });
      return;
    }
    nextFeePct = Math.round(parsedFee * 100) / 100;
  }

  try {
    await db.transaction(async (tx) => {
      await upsertPlatformSetting('escrow_telebirr_number', cleanTelebirr, tx);
      await upsertPlatformSetting('escrow_telebirr_name', (telebirr_name || 'iSaw market Escrow (Telebirr)').trim(), tx);
      await upsertPlatformSetting('escrow_cbe_account', cleanCbe, tx);
      await upsertPlatformSetting('escrow_cbe_name', (cbe_name || 'iSaw market Escrow (CBE)').trim(), tx);
      if (nextFeePct !== null) {
        await upsertPlatformSetting('escrow_fee_percent', String(nextFeePct), tx);
      }
    });
    res.json({ success: true, accounts: await getEscrowAccounts() });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

// ============================================================================
// SHOPS ("CREATE YOUR SHOP" UNIFIED MERCHANT ONBOARDING)
// ============================================================================

app.get('/api/shops', async (_req, res) => {
  const rows = await db.all(
    `SELECT s.id, s.owner_user_id, s.shop_name, s.slug, s.description, s.category,
            s.city, s.subcity_region, s.logo_url, s.is_verified, s.status, s.created_at,
            u.name AS owner_name, u.role AS owner_role,
            (SELECT COUNT(*) FROM products p WHERE p.seller_id = s.owner_user_id AND p.is_active = 1) AS product_count,
            COALESCE((SELECT MIN(COALESCE(p.moq, 1)) FROM products p WHERE p.seller_id = s.owner_user_id AND p.is_active = 1), 1) AS min_moq,
            (SELECT MIN(p.base_price) FROM products p WHERE p.seller_id = s.owner_user_id AND p.is_active = 1) AS min_price,
            (SELECT MAX(p.base_price) FROM products p WHERE p.seller_id = s.owner_user_id AND p.is_active = 1) AS max_price,
            (SELECT COUNT(DISTINCT oi.order_id) FROM order_items oi JOIN products p ON oi.product_id = p.id WHERE p.seller_id = s.owner_user_id AND oi.item_status != 'cancelled') AS order_count
     FROM shops s
     JOIN users u ON s.owner_user_id = u.id
     WHERE s.status = 'active'
     ORDER BY s.is_verified DESC, product_count DESC, s.id ASC`
  );
  res.json(rows);
});

app.get('/api/shops/me', authenticateToken, async (req: AuthedRequest, res) => {
  const shop = await getUserShop(req.user!.id);
  res.json({ shop: shop || null });
});

app.post('/api/shops/upload-logo', authenticateToken, upload.single('image'), (req: AuthedRequest, res) => {
  if (!req.file) {
    res.status(400).json({ error: 'Logo image file is required.' });
    return;
  }
  res.json({ success: true, url: `/uploads/${req.file.filename}` });
});

app.post('/api/shops', authenticateToken, async (req: AuthedRequest, res) => {
  if (req.user!.role === 'agent') {
    res.status(403).json({
      error: 'Delivery Fleet Agent accounts cannot open a storefront. Sign up with a standard account to open your shop.',
    });
    return;
  }

  const existing = await getUserShop(req.user!.id);
  if (existing) {
    res.status(409).json({ error: 'You already have a shop registered on this account.' });
    return;
  }

  const {
    shop_name,
    description,
    category,
    city,
    subcity_region,
    pickup_address,
    contact_phone,
    logo_url,
    payout_method,
    payout_account_number,
    payout_account_name,
  } = req.body as {
    shop_name?: string;
    description?: string;
    category?: string;
    city?: string;
    subcity_region?: string;
    pickup_address?: string;
    contact_phone?: string;
    logo_url?: string;
    payout_method?: string;
    payout_account_number?: string;
    payout_account_name?: string;
  };

  const cleanName = (shop_name || '').trim();
  const cleanPickup = (pickup_address || '').trim();
  if (cleanName.length < 2) {
    res.status(400).json({ error: 'Shop name must be at least 2 characters.' });
    return;
  }
  if (cleanPickup.length < 5) {
    res.status(400).json({ error: 'Enter your store or warehouse pickup address for iSaw market Fleet.' });
    return;
  }
  const rawPhoneInput = (contact_phone || req.user!.phone || '').trim();
  const cleanPhone = normalizeEthiopianPhone(rawPhoneInput);
  if (cleanPhone && !/^(09|07)\d{8}$/.test(cleanPhone)) {
    res.status(400).json({ error: 'Shop contact phone must be 10 digits starting with 09 or 07 (e.g. 0912345678).' });
    return;
  }
  if (!isSafeImageUrl(logo_url)) {
    res.status(400).json({ error: 'Invalid shop logo URL.' });
    return;
  }

  let resolvedPayoutMethod: string = 'Telebirr';
  let resolvedPayoutAcct: string | null = null;
  let resolvedPayoutName: string | null = null;
  const fallbackPhone = normalizeEthiopianPhone(cleanPhone || req.user!.phone);
  if (payout_account_number?.trim() || payout_method === 'CBE') {
    const dest = validatePayoutDestination(
      payout_method || 'Telebirr',
      payout_account_number,
      payout_account_name || req.user!.name
    );
    if (dest.error) {
      res.status(400).json({ error: dest.error });
      return;
    }
    resolvedPayoutMethod = dest.method;
    resolvedPayoutAcct = dest.accountNumber;
    resolvedPayoutName = dest.accountName;
  } else if (/^(09|07)\d{8}$/.test(fallbackPhone)) {
    resolvedPayoutMethod = 'Telebirr';
    resolvedPayoutAcct = fallbackPhone;
    resolvedPayoutName = req.user!.name;
  }

  const cleanCity = (city || 'Addis Ababa').trim();
  const cleanSubcity = isAddisAddress(cleanCity)
    ? (subcity_region || 'Bole').trim()
    : (subcity_region || 'Regional').trim();

  const baseSlug = slugifyShopName(cleanName);
  let slug = baseSlug;
  let suffix = 1;
  while (await db.get(`SELECT id FROM shops WHERE slug = ?`, slug)) {
    slug = `${baseSlug}-${req.user!.id}${suffix > 1 ? `-${suffix}` : ''}`;
    suffix++;
  }

  try {
    await db.transaction(async (tx) => {
      const ins = await tx.run(
        `INSERT INTO shops (owner_user_id, shop_name, slug, description, category, city, subcity_region, pickup_address, contact_phone, logo_url, payout_method, payout_account_number, payout_account_name, is_verified, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 'active')`,
        req.user!.id,
        cleanName,
        slug,
        description?.trim() || null,
        category?.trim() || 'Electronics',
        cleanCity,
        cleanSubcity,
        cleanPickup,
        cleanPhone || null,
        logo_url?.trim() || null,
        resolvedPayoutMethod,
        resolvedPayoutAcct,
        resolvedPayoutName
      );

      await tx.run(`UPDATE users SET pickup_address = ? WHERE id = ?`, cleanPickup, req.user!.id);
      await tx.run(
        `UPDATE products SET shop_id = ? WHERE seller_id = ? AND shop_id IS NULL`,
        Number(ins.lastInsertRowid),
        req.user!.id
      );

      await createNotification(
        req.user!.id,
        `Shop "${cleanName}" Is Live`,
        `Your wholesale supplier storefront is ready. Publish products, answer buyer RFQs, and request iSaw market Fleet Pickup whenever orders arrive.`,
        'order',
        'seller',
        tx
      );
      await notifyAdmins(
        `New Shop Opened: ${cleanName}`,
        `${req.user!.name} (${req.user!.phone}) opened a shop in ${cleanCity}${cleanSubcity ? ' · ' + cleanSubcity : ''}.`,
        'order',
        'admin',
        tx
      );
    });

    const shop = (await getUserShop(req.user!.id))!;
    const updatedUser = (await db.get<NonNullable<AuthedRequest['user']>>(
      `SELECT id, name, phone, email, role, region, pickup_address, is_online, status FROM users WHERE id = ?`,
      req.user!.id
    ))!;

    broadcastRealtime('delivery:sync', { kind: 'shop_created', shopId: shop.id });
    res.json({ success: true, shop, user: { ...updatedUser, shop } });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

app.patch('/api/shops/me', authenticateToken, requireSellerAccess, async (req: AuthedRequest, res) => {
  let shop = await getUserShop(req.user!.id);
  const {
    shop_name,
    description,
    category,
    city,
    subcity_region,
    pickup_address,
    contact_phone,
    logo_url,
    status,
    payout_method,
    payout_account_number,
    payout_account_name,
  } = req.body as {
    shop_name?: string;
    description?: string | null;
    category?: string;
    city?: string;
    subcity_region?: string | null;
    pickup_address?: string;
    contact_phone?: string | null;
    logo_url?: string | null;
    status?: 'active' | 'paused';
    payout_method?: string;
    payout_account_number?: string;
    payout_account_name?: string;
  };

  if (!shop) {
    res.status(404).json({ error: 'Shop not found. Create your shop first.' });
    return;
  }

  const nextName = shop_name !== undefined ? shop_name.trim() : shop.shop_name;
  if (nextName.length < 2) {
    res.status(400).json({ error: 'Shop name must be at least 2 characters.' });
    return;
  }
  const nextPickup = pickup_address !== undefined ? pickup_address.trim() : shop.pickup_address;
  if (nextPickup.length < 5) {
    res.status(400).json({ error: 'Pickup address is required.' });
    return;
  }
  const nextPhone =
    contact_phone !== undefined
      ? contact_phone?.trim()
        ? normalizeEthiopianPhone(contact_phone)
        : null
      : shop.contact_phone;
  if (nextPhone && !/^(09|07)\d{8}$/.test(nextPhone)) {
    res.status(400).json({ error: 'Shop contact phone must be 10 digits starting with 09 or 07 (e.g. 0912345678).' });
    return;
  }
  if (!isSafeImageUrl(logo_url)) {
    res.status(400).json({ error: 'Invalid shop logo URL.' });
    return;
  }
  const nextStatus =
    status && (status === 'active' || status === 'paused') && shop.status !== 'suspended'
      ? status
      : shop.status;

  let nextPayoutMethod = shop.payout_method || 'Telebirr';
  let nextPayoutAcct = shop.payout_account_number;
  let nextPayoutName = shop.payout_account_name;
  if (payout_method !== undefined || payout_account_number !== undefined || payout_account_name !== undefined) {
    const dest = validatePayoutDestination(
      payout_method ?? shop.payout_method,
      payout_account_number ?? shop.payout_account_number,
      payout_account_name ?? shop.payout_account_name
    );
    if (dest.error) {
      res.status(400).json({ error: dest.error });
      return;
    }
    nextPayoutMethod = dest.method;
    nextPayoutAcct = dest.accountNumber;
    nextPayoutName = dest.accountName;
  }

  const nextCity = city !== undefined ? city.trim() || shop.city : shop.city;
  const nextSubcity =
    subcity_region !== undefined ? subcity_region?.trim() || null : shop.subcity_region;

  await db.run(
    `UPDATE shops
     SET shop_name = ?,
         description = ?,
         category = ?,
         city = ?,
         subcity_region = ?,
         pickup_address = ?,
         contact_phone = ?,
         logo_url = ?,
         payout_method = ?,
         payout_account_number = ?,
         payout_account_name = ?,
         status = ?,
         updated_at = CURRENT_TIMESTAMP
     WHERE id = ?`,
    nextName,
    description !== undefined ? description?.trim() || null : shop.description,
    category?.trim() || shop.category,
    nextCity,
    nextSubcity,
    nextPickup,
    nextPhone,
    logo_url !== undefined ? logo_url?.trim() || null : shop.logo_url,
    nextPayoutMethod,
    nextPayoutAcct,
    nextPayoutName,
    nextStatus,
    shop.id
  );

  await db.run(`UPDATE users SET pickup_address = ? WHERE id = ?`, nextPickup, req.user!.id);

  shop = (await getUserShop(req.user!.id))!;
  const updatedUser = (await db.get<NonNullable<AuthedRequest['user']>>(
    `SELECT id, name, phone, email, role, region, pickup_address, is_online, status FROM users WHERE id = ?`,
    req.user!.id
  ))!;

  broadcastRealtime('delivery:sync', { kind: 'catalog_updated', shopId: shop.id });
  res.json({ success: true, shop, user: { ...updatedUser, shop } });
});

// ============================================================================
// DELIVERY RATES & CATALOG
// ============================================================================

app.get('/api/delivery/rates', (_req, res) => {
  res.json({
    addis_subcities: ADDIS_SUBCITIES,
    regional_cities: REGIONAL_CITIES,
    subcity_fees: SUBCITY_FEES,
    city_fees: CITY_FEES,
  });
});

app.get('/api/products', async (req, res) => {
  const { category, search, delivery_type, shop_id } = req.query as Record<string, string>;
  let sql = `
    SELECT p.*,
           COALESCE(s.shop_name, u.name) AS seller_name,
           u.role AS seller_role,
           s.id AS shop_id,
           s.shop_name,
           s.slug AS shop_slug,
           s.logo_url AS shop_logo,
           s.city AS shop_city,
           s.subcity_region AS shop_subcity,
           COALESCE(s.is_verified, 1) AS shop_verified
    FROM products p
    JOIN users u ON p.seller_id = u.id
    LEFT JOIN shops s ON s.owner_user_id = p.seller_id
    WHERE p.is_active = 1
      AND (s.id IS NULL OR s.status = 'active')
  `;
  const params: Array<string | number> = [];

  if (category && category !== 'All') {
    sql += ` AND p.category = ?`;
    params.push(category);
  }
  if (delivery_type && delivery_type !== 'all') {
    sql += ` AND p.delivery_type = ?`;
    params.push(delivery_type);
  }
  if (shop_id && Number.isInteger(Number(shop_id))) {
    sql += ` AND s.id = ?`;
    params.push(Number(shop_id));
  }
  if (search && search.trim()) {
    sql += ` AND (lower(p.name_en) LIKE ? OR lower(coalesce(p.name_am,'')) LIKE ? OR lower(p.description_en) LIKE ? OR lower(coalesce(s.shop_name,'')) LIKE ?)`;
    const term = `%${search.trim().toLowerCase()}%`;
    params.push(term, term, term, term);
  }
  sql += ` ORDER BY p.id DESC`;

  const rows = await db.all<Record<string, unknown>>(sql, ...params);
  const enriched = await Promise.all(
    rows.map(async (p) => ({
      ...p,
      gallery_images: parseGallery(p.gallery_images as string),
      discounts: await getProductDiscounts(Number(p.id)),
    }))
  );
  res.json(enriched);
});

app.get('/api/products/:id', async (req, res) => {
  const p = await db.get<Record<string, unknown>>(
    `SELECT p.*,
            COALESCE(s.shop_name, u.name) AS seller_name,
            u.role AS seller_role,
            s.id AS shop_id,
            s.shop_name,
            s.slug AS shop_slug,
            s.logo_url AS shop_logo,
            s.city AS shop_city,
            s.subcity_region AS shop_subcity,
            COALESCE(s.is_verified, 1) AS shop_verified,
            COALESCE(s.status, 'active') AS shop_status
     FROM products p
     JOIN users u ON p.seller_id = u.id
     LEFT JOIN shops s ON s.owner_user_id = p.seller_id
     WHERE p.id = ?`,
    Number(req.params.id)
  );
  if (!p) {
    res.status(404).json({ error: 'Product not found.' });
    return;
  }
  res.json({
    ...p,
    gallery_images: parseGallery(p.gallery_images as string),
    discounts: await getProductDiscounts(Number(p.id)),
  });
});

// ============================================================================
// WISHLIST
// ============================================================================

app.get('/api/wishlist', authenticateToken, async (req: AuthedRequest, res) => {
  const rows = await db.all<{ product_id: number }>(
    `SELECT product_id FROM wishlist WHERE user_id = ?`,
    req.user!.id
  );
  res.json(rows.map((r) => r.product_id));
});

app.post('/api/wishlist/toggle', authenticateToken, async (req: AuthedRequest, res) => {
  const { product_id } = req.body as { product_id?: number };
  if (!product_id) {
    res.status(400).json({ error: 'product_id required.' });
    return;
  }
  const existing = await db.get<{ id: number }>(
    `SELECT id FROM wishlist WHERE user_id = ? AND product_id = ?`,
    req.user!.id,
    Number(product_id)
  );
  if (existing) {
    await db.run(`DELETE FROM wishlist WHERE id = ?`, existing.id);
    res.json({ wishlisted: false });
  } else {
    await db.run(`INSERT INTO wishlist (user_id, product_id) VALUES (?, ?)`, req.user!.id, Number(product_id));
    res.json({ wishlisted: true });
  }
});

// ============================================================================
// CART & LIVE DELIVERY ESTIMATE
// ============================================================================

async function getValidatedAcceptedQuote(
  quoteId: number | null | undefined,
  buyerId: number,
  productId: number
): Promise<{ id: number; quoted_unit_price: number; moq: number } | null> {
  if (!quoteId || !Number.isInteger(Number(quoteId))) return null;
  const row = await db.get<{
    id: number;
    quoted_unit_price: number;
    moq: number;
    product_id: number | null;
    status: string;
    buyer_id: number;
  }>(
    `SELECT q.id, q.quoted_unit_price, q.moq, q.product_id, q.status, r.buyer_id
     FROM rfq_quotes q
     JOIN rfqs r ON q.rfq_id = r.id
     WHERE q.id = ?`,
    Number(quoteId)
  );
  if (!row || row.buyer_id !== buyerId || row.status !== 'accepted' || row.product_id !== productId) {
    return null;
  }
  return {
    id: row.id,
    quoted_unit_price: Number(row.quoted_unit_price),
    moq: Math.max(1, Number(row.moq) || 1),
  };
}

async function resolveCartItemPricing(params: {
  userId: number;
  productId: number;
  basePrice: number;
  quantity: number;
  productMoq: number;
  rfqQuoteId?: number | null;
}) {
  const acceptedQuote = await getValidatedAcceptedQuote(params.rfqQuoteId, params.userId, params.productId);
  if (acceptedQuote) {
    return {
      unitPrice: Math.round(acceptedQuote.quoted_unit_price * 100) / 100,
      discountPercent: 0,
      requiredMoq: acceptedQuote.moq,
      appliedQuoteId: acceptedQuote.id,
    };
  }
  const discounts = await getProductDiscounts(params.productId);
  const { unitPrice, discountPercent } = calcDiscountedUnitPrice(params.basePrice, params.quantity, discounts);
  return {
    unitPrice,
    discountPercent,
    requiredMoq: Math.max(1, Number(params.productMoq) || 1),
    appliedQuoteId: null,
  };
}

app.get('/api/cart', authenticateToken, async (req: AuthedRequest, res) => {
  const rows = await db.all<Record<string, unknown>>(
    `SELECT c.id AS cart_id, c.quantity, c.quoted_unit_price, c.rfq_quote_id,
            p.id AS product_id, p.name_en, p.name_am, p.base_price, p.main_image,
            p.stock_qty, p.moq, p.unit_label, p.\`condition\`, p.category, p.delivery_type, p.custom_delivery_fee,
            p.seller_id, COALESCE(s.shop_name, u.name) AS seller_name, u.role AS seller_role
     FROM cart_items c
     JOIN products p ON c.product_id = p.id
     JOIN users u ON p.seller_id = u.id
     LEFT JOIN shops s ON s.owner_user_id = p.seller_id
     WHERE c.user_id = ?
     ORDER BY c.id DESC`,
    req.user!.id
  );

  const items = await Promise.all(
    rows.map(async (row) => {
      const pricing = await resolveCartItemPricing({
        userId: req.user!.id,
        productId: Number(row.product_id),
        basePrice: Number(row.base_price),
        quantity: Number(row.quantity),
        productMoq: Number(row.moq || 1),
        rfqQuoteId: row.rfq_quote_id ? Number(row.rfq_quote_id) : null,
      });
      return {
        ...row,
        moq: pricing.requiredMoq,
        unit_label: String(row.unit_label || 'piece'),
        quoted_unit_price: pricing.appliedQuoteId ? pricing.unitPrice : null,
        rfq_quote_id: pricing.appliedQuoteId,
        unit_price: pricing.unitPrice,
        discount_percent: pricing.discountPercent,
      };
    })
  );
  res.json(items);
});

app.post('/api/cart/add', authenticateToken, async (req: AuthedRequest, res) => {
  const { product_id, quantity, rfq_quote_id } = req.body as {
    product_id?: number;
    quantity?: number;
    rfq_quote_id?: number;
  };
  const qty = Math.max(1, Math.floor(Number(quantity) || 1));
  const prod = await db.get<{
    id: number;
    seller_id: number;
    stock_qty: number;
    moq: number;
    unit_label: string;
    is_active: number;
    shop_status: string | null;
  }>(
    `SELECT p.id, p.seller_id, p.stock_qty, p.moq, p.unit_label, p.is_active, s.status AS shop_status
     FROM products p
     LEFT JOIN shops s ON s.owner_user_id = p.seller_id
     WHERE p.id = ?`,
    Number(product_id)
  );

  if (!prod || !prod.is_active) {
    res.status(404).json({ error: 'Product unavailable.' });
    return;
  }
  if (prod.shop_status && prod.shop_status !== 'active') {
    res.status(400).json({ error: 'This supplier shop is currently paused or suspended and cannot accept orders.' });
    return;
  }
  if (prod.seller_id === req.user!.id) {
    res.status(400).json({ error: 'You cannot add products from your own shop to your bag.' });
    return;
  }

  let appliedQuote: { id: number; quoted_unit_price: number; moq: number } | null = null;
  if (rfq_quote_id !== undefined && rfq_quote_id !== null) {
    appliedQuote = await getValidatedAcceptedQuote(Number(rfq_quote_id), req.user!.id, prod.id);
    if (!appliedQuote) {
      res.status(400).json({ error: 'Invalid or unaccepted RFQ quote for this product.' });
      return;
    }
  }

  const requiredMoq = appliedQuote ? appliedQuote.moq : Math.max(1, Number(prod.moq) || 1);
  const existing = await db.get<{ id: number; quantity: number }>(
    `SELECT id, quantity FROM cart_items WHERE user_id = ? AND product_id = ?`,
    req.user!.id,
    prod.id
  );

  const targetQty = appliedQuote ? Math.max(qty, requiredMoq) : (existing?.quantity || 0) + qty;
  if (targetQty < requiredMoq) {
    res.status(400).json({
      error: `Minimum order quantity (MOQ) is ${requiredMoq} ${prod.unit_label || 'piece'}(s).`,
    });
    return;
  }
  if (targetQty > prod.stock_qty) {
    res.status(400).json({ error: `Only ${prod.stock_qty} ${prod.unit_label || 'piece'}(s) in stock.` });
    return;
  }

  if (existing) {
    await db.run(
      `UPDATE cart_items
       SET quantity = ?,
           quoted_unit_price = COALESCE(?, quoted_unit_price),
           rfq_quote_id = COALESCE(?, rfq_quote_id)
       WHERE id = ?`,
      targetQty,
      appliedQuote ? appliedQuote.quoted_unit_price : null,
      appliedQuote ? appliedQuote.id : null,
      existing.id
    );
  } else {
    await db.run(
      `INSERT INTO cart_items (user_id, product_id, quantity, quoted_unit_price, rfq_quote_id)
       VALUES (?, ?, ?, ?, ?)`,
      req.user!.id,
      prod.id,
      targetQty,
      appliedQuote ? appliedQuote.quoted_unit_price : null,
      appliedQuote ? appliedQuote.id : null
    );
  }
  res.json({ success: true });
});

app.put('/api/cart/update', authenticateToken, async (req: AuthedRequest, res) => {
  const { cart_item_id, new_quantity } = req.body as { cart_item_id?: number; new_quantity?: number };
  const qty = Math.floor(Number(new_quantity));
  if (!cart_item_id || !Number.isFinite(qty) || qty < 1) {
    res.status(400).json({ error: 'Valid quantity (>= 1) required.' });
    return;
  }
  const row = await db.get<{
    id: number;
    product_id: number;
    rfq_quote_id: number | null;
    stock_qty: number;
    moq: number;
    unit_label: string;
  }>(
    `SELECT c.id, c.product_id, c.rfq_quote_id, p.stock_qty, p.moq, p.unit_label
     FROM cart_items c
     JOIN products p ON c.product_id = p.id
     WHERE c.id = ? AND c.user_id = ?`,
    Number(cart_item_id),
    req.user!.id
  );
  if (!row) {
    res.status(404).json({ error: 'Cart item not found.' });
    return;
  }
  const acceptedQuote = await getValidatedAcceptedQuote(row.rfq_quote_id, req.user!.id, row.product_id);
  const requiredMoq = acceptedQuote ? acceptedQuote.moq : Math.max(1, Number(row.moq) || 1);
  if (qty < requiredMoq) {
    res.status(400).json({
      error: `Minimum order quantity (MOQ) is ${requiredMoq} ${row.unit_label || 'piece'}(s).`,
    });
    return;
  }
  if (qty > row.stock_qty) {
    res.status(400).json({ error: `Only ${row.stock_qty} ${row.unit_label || 'piece'}(s) available.` });
    return;
  }
  await db.run(`UPDATE cart_items SET quantity = ? WHERE id = ?`, qty, row.id);
  res.json({ success: true });
});

app.delete('/api/cart/:cartId', authenticateToken, async (req: AuthedRequest, res) => {
  await db.run(`DELETE FROM cart_items WHERE id = ? AND user_id = ?`, Number(req.params.cartId), req.user!.id);
  res.json({ success: true });
});

app.get('/api/cart/delivery-estimate', authenticateToken, async (req: AuthedRequest, res) => {
  const addressId = Number(req.query.address_id);
  if (!addressId) {
    res.status(400).json({ error: 'address_id is required.' });
    return;
  }
  const address = await db.get<{ id: number; city: string; subcity_region: string | null; specific_address: string }>(
    `SELECT id, city, subcity_region, specific_address FROM addresses WHERE id = ? AND user_id = ?`,
    addressId,
    req.user!.id
  );

  if (!address) {
    res.status(404).json({ error: 'Address not found.' });
    return;
  }

  let sql = `
    SELECT c.id AS cart_id, c.quantity, c.quoted_unit_price, c.rfq_quote_id,
           p.id AS product_id, p.name_en, p.base_price, p.moq,
           p.delivery_type, p.custom_delivery_fee, u.role AS seller_role
    FROM cart_items c
    JOIN products p ON c.product_id = p.id
    JOIN users u ON p.seller_id = u.id
    WHERE c.user_id = ?
  `;
  const cartIdsParam = String(req.query.cart_ids || '');
  const selectedIds = cartIdsParam
    .split(',')
    .map((s) => Number(s.trim()))
    .filter((n) => Number.isInteger(n) && n > 0);

  if (selectedIds.length > 0) {
    sql += ` AND c.id IN (${selectedIds.map(() => '?').join(',')})`;
  }
  const items = await db.all<{
    cart_id: number;
    quantity: number;
    quoted_unit_price: number | null;
    rfq_quote_id: number | null;
    product_id: number;
    name_en: string;
    base_price: number;
    moq: number;
    delivery_type: string;
    custom_delivery_fee: number | null;
    seller_role: string;
  }>(sql, req.user!.id, ...selectedIds);

  let totalItems = 0;
  let totalDelivery = 0;
  let codOnlyRequired = false;
  let hasThirdPartyItems = false;

  const breakdown = [];
  for (const item of items) {
    const pricing = await resolveCartItemPricing({
      userId: req.user!.id,
      productId: item.product_id,
      basePrice: item.base_price,
      quantity: item.quantity,
      productMoq: item.moq,
      rfqQuoteId: item.rfq_quote_id,
    });
    const fee = calcDeliveryFee(item, address);
    if (item.delivery_type === 'cod_only') codOnlyRequired = true;
    if (item.seller_role !== 'admin') hasThirdPartyItems = true;
    totalItems += pricing.unitPrice * item.quantity;
    totalDelivery += fee;
    breakdown.push({
      cart_id: item.cart_id,
      product_id: item.product_id,
      unit_price: pricing.unitPrice,
      discount_percent: pricing.discountPercent,
      line_total: pricing.unitPrice * item.quantity,
      delivery_fee: fee,
      delivery_handler: item.seller_role === 'admin' ? 'platform' : 'seller',
      delivery_type: item.delivery_type,
    });
  }

  const codAllowed = !hasThirdPartyItems;
  const codConflict = hasThirdPartyItems && codOnlyRequired;

  res.json({
    breakdown,
    total_items: Math.round(totalItems * 100) / 100,
    total_delivery: Math.round(totalDelivery * 100) / 100,
    grand_total: Math.round((totalItems + totalDelivery) * 100) / 100,
    city: address.city,
    subcity: address.subcity_region,
    is_addis: isAddisAddress(address.city),
    cod_only_required: codOnlyRequired,
    has_third_party_items: hasThirdPartyItems,
    cod_allowed: codAllowed,
    cod_conflict: codConflict,
  });
});

// ============================================================================
// USER ADDRESSES
// ============================================================================

app.get('/api/user/addresses', authenticateToken, async (req: AuthedRequest, res) => {
  const rows = await db.all(
    `SELECT * FROM addresses WHERE user_id = ? ORDER BY is_default DESC, id DESC`,
    req.user!.id
  );
  res.json(rows);
});

app.post('/api/user/addresses', authenticateToken, async (req: AuthedRequest, res) => {
  const {
    label,
    full_name,
    phone_number,
    destination_type,
    city,
    subcity_region,
    woreda,
    specific_address,
    landmark,
    postal_code,
    is_default,
  } = req.body as Record<string, string | number | boolean | undefined>;

  if (!label || !full_name || !phone_number || !city || !specific_address) {
    res.status(400).json({ error: 'Label, full name, phone, city, and street address are required.' });
    return;
  }

  const destType = destination_type === 'outside_addis' || !isAddisAddress(String(city)) ? 'outside_addis' : 'addis_ababa';
  const countRow = await db.get<{ cnt: number }>(`SELECT COUNT(*) AS cnt FROM addresses WHERE user_id = ?`, req.user!.id);
  const count = Number(countRow?.cnt || 0);
  const makeDefault = is_default || count === 0 ? 1 : 0;

  if (makeDefault) {
    await db.run(`UPDATE addresses SET is_default = 0 WHERE user_id = ?`, req.user!.id);
  }

  const rawPhone = String(phone_number).trim();
  const normalizedPhone = normalizeEthiopianPhone(rawPhone);
  const storedPhone = /^(09|07)\d{8}$/.test(normalizedPhone) ? normalizedPhone : rawPhone;

  const result = await db.run(
    `INSERT INTO addresses (user_id, label, full_name, phone_number, destination_type, city, subcity_region, woreda, specific_address, landmark, postal_code, is_default)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    req.user!.id,
    String(label).trim(),
    String(full_name).trim(),
    storedPhone,
    destType,
    String(city).trim(),
    subcity_region ? String(subcity_region).trim() : null,
    woreda ? String(woreda).trim() : null,
    String(specific_address).trim(),
    landmark ? String(landmark).trim() : null,
    postal_code ? String(postal_code).trim() : null,
    makeDefault
  );

  // If a Google or Firebase sign-in user hasn't linked an Ethiopian phone number yet, upgrade their account phone safely
  if (
    (req.user!.phone.startsWith('google:') || req.user!.phone.startsWith('firebase:')) &&
    /^(09|07)\d{8}$/.test(normalizedPhone)
  ) {
    const phoneInUse = await db.get(
      `SELECT id FROM users WHERE phone = ? AND id != ?`,
      normalizedPhone,
      req.user!.id
    );
    if (!phoneInUse) {
      await db.run(`UPDATE users SET phone = ? WHERE id = ?`, normalizedPhone, req.user!.id);
    }
  }

  const created = await db.get(`SELECT * FROM addresses WHERE id = ?`, result.lastInsertRowid);
  res.json({ success: true, address: created });
});

app.patch('/api/user/addresses/:id/default', authenticateToken, async (req: AuthedRequest, res) => {
  const addrId = Number(req.params.id);
  const owned = await db.get(`SELECT id FROM addresses WHERE id = ? AND user_id = ?`, addrId, req.user!.id);
  if (!owned) {
    res.status(404).json({ error: 'Address not found.' });
    return;
  }
  await db.run(`UPDATE addresses SET is_default = 0 WHERE user_id = ?`, req.user!.id);
  await db.run(`UPDATE addresses SET is_default = 1 WHERE id = ?`, addrId);
  res.json({ success: true });
});

// ============================================================================
// ORDER PLACEMENT & BUYER TRACKER
// ============================================================================

app.post('/api/orders/place', authenticateToken, (req: AuthedRequest, res, next) => {
  proofUpload.single('proof_image')(req, res, (err) => {
    if (err) {
      res.status(400).json({ error: (err as Error).message || 'Invalid payment receipt upload.' });
      return;
    }
    next();
  });
}, async (req: AuthedRequest, res) => {
  if (!checkRateLimit('order_place', req.user!.id, 12, 60_000)) {
    res.status(429).json({ error: 'Too many order submissions. Please wait a minute before trying again.' });
    return;
  }

  const rawBody = req.body as {
    address_id?: string | number;
    selected_cart_ids?: string | number[];
    payment_method?: string;
    payment_reference?: string;
  };

  const addressId = Number(rawBody.address_id);
  let selectedIds: number[] = [];
  if (Array.isArray(rawBody.selected_cart_ids)) {
    selectedIds = rawBody.selected_cart_ids.map(Number).filter((n) => Number.isInteger(n) && n > 0);
  } else if (typeof rawBody.selected_cart_ids === 'string') {
    try {
      const parsed = JSON.parse(rawBody.selected_cart_ids);
      if (Array.isArray(parsed)) {
        selectedIds = parsed.map(Number).filter((n) => Number.isInteger(n) && n > 0);
      }
    } catch {
      selectedIds = rawBody.selected_cart_ids
        .split(',')
        .map(Number)
        .filter((n) => Number.isInteger(n) && n > 0);
    }
  }

  if (!addressId || selectedIds.length === 0) {
    res.status(400).json({ error: 'Delivery address and at least one cart item are required.' });
    return;
  }

  const address = await db.get<{
    id: number;
    city: string;
    subcity_region: string | null;
    specific_address: string;
  }>(
    `SELECT * FROM addresses WHERE id = ? AND user_id = ?`,
    addressId,
    req.user!.id
  );

  if (!address) {
    res.status(404).json({ error: 'Selected delivery address not found.' });
    return;
  }

  const placeholders = selectedIds.map(() => '?').join(',');
  const cartItems = await db.all<{
    cart_id: number;
    quantity: number;
    quoted_unit_price: number | null;
    rfq_quote_id: number | null;
    product_id: number;
    name_en: string;
    base_price: number;
    stock_qty: number;
    moq: number;
    unit_label: string;
    is_active: number;
    seller_id: number;
    delivery_type: string;
    custom_delivery_fee: number | null;
    seller_role: string;
    seller_name: string;
    shop_status: string | null;
  }>(
    `SELECT c.id AS cart_id, c.quantity, c.quoted_unit_price, c.rfq_quote_id,
            p.id AS product_id, p.name_en, p.base_price, p.stock_qty, p.moq, p.unit_label, p.is_active,
            p.seller_id, p.delivery_type, p.custom_delivery_fee,
            u.role AS seller_role, COALESCE(s.shop_name, u.name) AS seller_name,
            s.status AS shop_status
     FROM cart_items c
     JOIN products p ON c.product_id = p.id
     JOIN users u ON p.seller_id = u.id
     LEFT JOIN shops s ON s.owner_user_id = p.seller_id
     WHERE c.id IN (${placeholders}) AND c.user_id = ?`,
    ...selectedIds,
    req.user!.id
  );

  if (cartItems.length === 0) {
    res.status(400).json({ error: 'Selected cart items not found.' });
    return;
  }
  if (cartItems.some((i) => !i.is_active || (i.shop_status && i.shop_status !== 'active'))) {
    res.status(400).json({
      error: 'One or more selected items belong to a paused or suspended supplier/listing. Remove them from your bag to proceed.',
    });
    return;
  }
  if (cartItems.some((i) => i.seller_id === req.user!.id)) {
    res.status(400).json({ error: 'You cannot place an order for items from your own shop.' });
    return;
  }

  const paymentMethod: 'COD' | 'Telebirr' | 'CBE' =
    rawBody.payment_method === 'Telebirr' || rawBody.payment_method === 'CBE' ? rawBody.payment_method : 'COD';

  const hasThirdParty = cartItems.some((i) => i.seller_role !== 'admin');
  const hasCodOnly = cartItems.some((i) => i.delivery_type === 'cod_only');

  if (hasThirdParty && hasCodOnly) {
    res.status(400).json({
      error:
        'Admin COD-Only items cannot be combined in the same order as third-party supplier items requiring Trade Assurance escrow payment. Place them as separate orders.',
    });
    return;
  }
  if (hasThirdParty && paymentMethod === 'COD') {
    res.status(400).json({
      error:
        'Cash on Delivery (COD) is available only for Admin Flagship items. Third-party supplier orders require upfront Telebirr or CBE Trade Assurance payment.',
    });
    return;
  }
  if (hasCodOnly && paymentMethod !== 'COD') {
    res.status(400).json({ error: 'One or more selected items require Cash on Delivery (COD).' });
    return;
  }

  const deliveryRegion: 'INSIDE_ADDIS' | 'OUTSIDE_ADDIS' = isAddisAddress(address.city)
    ? 'INSIDE_ADDIS'
    : 'OUTSIDE_ADDIS';
  const exactLocation = isAddisAddress(address.city) ? address.subcity_region : address.city;

  const computed: Array<
    (typeof cartItems)[number] & {
      unitPrice: number;
      discountPercent: number;
      fee: number;
      isPlatform: boolean;
      handler: 'platform' | 'seller';
    }
  > = [];
  for (const item of cartItems) {
    const pricing = await resolveCartItemPricing({
      userId: req.user!.id,
      productId: item.product_id,
      basePrice: item.base_price,
      quantity: item.quantity,
      productMoq: item.moq,
      rfqQuoteId: item.rfq_quote_id,
    });
    if (item.quantity < pricing.requiredMoq) {
      res.status(400).json({
        error: `Minimum order quantity (MOQ) for ${item.name_en} is ${pricing.requiredMoq} ${item.unit_label || 'piece'}(s).`,
      });
      return;
    }
    if (item.quantity > item.stock_qty) {
      res.status(400).json({ error: `Insufficient stock for ${item.name_en} (${item.stock_qty} left).` });
      return;
    }
    const fee = calcDeliveryFee(item, address);
    const isPlatform = item.seller_role === 'admin';
    computed.push({
      ...item,
      unitPrice: pricing.unitPrice,
      discountPercent: pricing.discountPercent,
      fee,
      isPlatform,
      handler: (isPlatform ? 'platform' : 'seller') as 'platform' | 'seller',
    });
  }

  let normalizedPaymentRef: string | null = null;
  if (paymentMethod === 'Telebirr' || paymentMethod === 'CBE') {
    const refTrimmed = (rawBody.payment_reference || '').trim().toUpperCase();
    if (!refTrimmed) {
      res.status(400).json({ error: `Transaction reference is required for ${paymentMethod}.` });
      return;
    }
    if (!/^[A-Z0-9][A-Z0-9\-_/.]{3,63}$/.test(refTrimmed)) {
      res.status(400).json({
        error: 'Transaction reference must be 4–64 letters/numbers (e.g. FT26050D5LKK or TB123456).',
      });
      return;
    }
    const existingRefOrder = await db.get<{ id: number }>(
      `SELECT id FROM orders
       WHERE UPPER(TRIM(payment_reference)) = ?
         AND payment_method = ?
         AND status != 'Cancelled'
         AND payment_status NOT IN ('Rejected', 'Refunded')
       LIMIT 1`,
      refTrimmed,
      paymentMethod
    );
    if (existingRefOrder) {
      res.status(409).json({
        error: `Transaction reference ${refTrimmed} was already submitted on Order #${existingRefOrder.id}. Duplicate references are blocked for security.`,
      });
      return;
    }
    normalizedPaymentRef = refTrimmed;
  }

  const itemsTotal = Math.round(computed.reduce((s, i) => s + i.unitPrice * i.quantity, 0) * 100) / 100;
  const deliveryTotal = Math.round(computed.reduce((s, i) => s + i.fee, 0) * 100) / 100;
  const grandTotal = Math.round((itemsTotal + deliveryTotal) * 100) / 100;

  const isCOD = paymentMethod === 'COD';
  const paymentStatus = isCOD ? 'COD' : 'Pending Verification';
  const orderStatus = isCOD ? 'Approved' : 'Processing';

  let proofStorageRef: string | null = null;
  let proofSha256: string | null = null;
  let proofAbsolutePath: string | null = null;
  if (req.file?.buffer) {
    const detected = detectSafeImageMime(req.file.buffer);
    if (!detected) {
      res.status(400).json({
        error: 'Uploaded payment receipt failed image integrity validation. Upload a valid PNG, JPG, or WEBP screenshot.',
      });
      return;
    }
    proofSha256 = crypto.createHash('sha256').update(req.file.buffer).digest('hex');
    const dupProof = await db.get<{ id: number }>(
      `SELECT id FROM orders
       WHERE proof_sha256 = ?
         AND status != 'Cancelled'
         AND payment_status NOT IN ('Rejected', 'Refunded')
       LIMIT 1`,
      proofSha256
    );
    if (dupProof) {
      res.status(409).json({
        error: `This payment receipt screenshot was already submitted for Order #${dupProof.id}. Reusing receipts across orders is blocked.`,
      });
      return;
    }
    const safeFilename = `proof_${crypto.randomUUID()}${detected.ext}`;
    proofAbsolutePath = path.resolve(privateProofsDir, safeFilename);
    if (!proofAbsolutePath.startsWith(privateProofsDir + path.sep)) {
      res.status(400).json({ error: 'Invalid proof destination.' });
      return;
    }
    fs.writeFileSync(proofAbsolutePath, req.file.buffer, { mode: 0o600 });
    proofStorageRef = `private:${safeFilename}`;
  }

  try {
    const orderId = await db.transaction(async (tx) => {
      const orderResult = await tx.run(
        `INSERT INTO orders (user_id, address_id, items_total, delivery_total, total_amount, payment_method, payment_status, payment_reference, proof_image, proof_sha256, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        req.user!.id,
        addressId,
        itemsTotal,
        deliveryTotal,
        grandTotal,
        paymentMethod,
        paymentStatus,
        normalizedPaymentRef,
        proofStorageRef,
        proofSha256,
        orderStatus
      );
      const newOrderId = Number(orderResult.lastInsertRowid);

      await logPaymentAudit(
        {
          orderId: newOrderId,
          actorUserId: req.user!.id,
          actorName: req.user!.name,
          actorRole: req.user!.role,
          action: 'submitted',
          paymentMethod,
          paymentReference: normalizedPaymentRef,
          amountEtb: grandTotal,
          note: isCOD
            ? 'COD order placed'
            : `${paymentMethod} receipt submitted${proofSha256 ? ` (SHA-256 ${proofSha256.slice(0, 12)})` : ' (no screenshot)'}`,
          ipAddress: getClientIp(req),
        },
        tx
      );

      for (const item of computed) {
        let itemStatus = 'awaiting_payment';
        if (isCOD) {
          itemStatus = item.isPlatform ? 'assigned' : 'waiting_seller_shipment';
        }

        const itemResult = await tx.run(
          `INSERT INTO order_items (order_id, product_id, quantity, unit_price, discount_percent, price_at_purchase, delivery_handler, delivery_fee, delivery_region, item_status, pickup_source)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          newOrderId,
          item.product_id,
          item.quantity,
          item.unitPrice,
          item.discountPercent,
          item.unitPrice,
          item.handler,
          item.fee,
          deliveryRegion,
          itemStatus,
          item.isPlatform ? 'hub' : 'seller'
        );
        const orderItemId = Number(itemResult.lastInsertRowid);

        if (isCOD) {
          if (item.isPlatform) {
            const agent = await autoAssignAgent(deliveryRegion, exactLocation, tx);
            const delStatus = agent ? 'assigned' : 'unassigned';
            await tx.run(
              `INSERT INTO deliveries (order_item_id, agent_id, delivery_fee, status, assigned_at)
               VALUES (?, ?, ?, ?, ?)`,
              orderItemId,
              agent ? agent.id : null,
              item.fee,
              delStatus,
              agent ? toDbTimestamp() : null
            );

            if (!agent) {
              await tx.run(`UPDATE order_items SET item_status = 'unassigned' WHERE id = ?`, orderItemId);
              await logDeliveryEvent(
                orderItemId,
                newOrderId,
                'system',
                'iSaw market Dispatch',
                'unassigned_alert',
                `No online agent in ${exactLocation || deliveryRegion} — queued for admin assignment`,
                tx
              );
              await notifyAdmins(
                `Unassigned Delivery (#${newOrderId})`,
                `${item.name_en} for ${address.city}${address.subcity_region ? ', ' + address.subcity_region : ''} needs manual agent assignment.`,
                'alert',
                'admin',
                tx
              );
            } else {
              await logDeliveryEvent(
                orderItemId,
                newOrderId,
                'system',
                'iSaw market Dispatch',
                'auto_assigned',
                `Auto-assigned to ${agent.name} (${agent.region || deliveryRegion})`,
                tx
              );
              await createNotification(
                agent.id,
                `New Delivery Assigned (#${newOrderId})`,
                `${item.name_en} · Deliver to ${address.city}${address.subcity_region ? ', ' + address.subcity_region : ''} (Fee: ${item.fee} ETB).`,
                'delivery',
                'agent',
                tx
              );
            }
          } else {
            await logDeliveryEvent(
              orderItemId,
              newOrderId,
              'system',
              'iSaw market Dispatch',
              'created',
              `Routed to supplier ${item.seller_name} — pack item and request iSaw market Fleet Pickup (buyer address protected)`,
              tx
            );
            await createNotification(
              item.seller_id,
              `New Order #${newOrderId} — Ready to Pack`,
              `${item.name_en} (Qty ${item.quantity}) for ${address.city}${address.subcity_region ? ' · ' + address.subcity_region : ''}. Pack and request Fleet Pickup (buyer contact & address protected).`,
              'order',
              'seller',
              tx
            );
          }
        } else {
          await logDeliveryEvent(
            orderItemId,
            newOrderId,
            'customer',
            req.user!.name,
            'proof_submitted',
            `Submitted ${paymentMethod} Ref ${normalizedPaymentRef} — awaiting admin payment verification`,
            tx
          );
        }

        await tx.run(`UPDATE products SET stock_qty = stock_qty - ? WHERE id = ?`, item.quantity, item.product_id);
      }

      await tx.run(
        `DELETE FROM cart_items WHERE id IN (${placeholders}) AND user_id = ?`,
        ...selectedIds,
        req.user!.id
      );

      if (!isCOD) {
        await notifyAdmins(
          `Pending ${paymentMethod} Payment (#${newOrderId})`,
          `${req.user!.name} submitted Ref ${normalizedPaymentRef} (${grandTotal.toLocaleString()} ETB) for approval.`,
          'payment',
          'admin',
          tx
        );
      } else {
        await createNotification(
          req.user!.id,
          `Order #${newOrderId} Confirmed`,
          `Your COD order (${grandTotal.toLocaleString()} ETB) has been dispatched.`,
          'delivery',
          'track',
          tx
        );
      }

      return newOrderId;
    });

    broadcastRealtime('delivery:sync', { kind: 'order_placed', orderId });
    void sendOrderPlacedSmsAlerts(orderId).catch(() => {});
    void sendOrderPlacedTelegramAlerts(orderId).catch(() => {});
    res.json({
      success: true,
      orderId,
      deliveryRegion,
      itemsTotal,
      deliveryTotal,
      grandTotal,
      paymentStatus,
      orderStatus,
    });
  } catch (err) {
    if (proofAbsolutePath && fs.existsSync(proofAbsolutePath)) {
      try {
        fs.unlinkSync(proofAbsolutePath);
      } catch {
        // ignore cleanup error
      }
    }
    res.status(500).json({ error: (err as Error).message });
  }
});

async function serveOrderProofFile(
  req: AuthedRequest,
  res: express.Response,
  orderId: number,
  variant: 'proof' | 'rejection_proof'
) {
  const col = variant === 'rejection_proof' ? 'rejection_proof_image' : 'proof_image';
  const order = await db.get<{
    id: number;
    user_id: number;
    payment_method: string;
    payment_reference: string | null;
    total_amount: number;
    target_proof: string | null;
  }>(
    `SELECT id, user_id, payment_method, payment_reference, total_amount, ${col} AS target_proof
     FROM orders WHERE id = ?`,
    orderId
  );

  if (!order) {
    res.status(404).json({ error: 'Order not found.' });
    return;
  }

  const isOwner = order.user_id === req.user!.id;
  const isAdmin = req.user!.role === 'admin';
  if (!isOwner && !isAdmin) {
    res.status(403).json({ error: 'Access denied: payment receipts are restricted to the buyer and verified Operations Admins.' });
    return;
  }
  if (!order.target_proof) {
    res.status(404).json({
      error: variant === 'rejection_proof'
        ? 'No annotated rejection screenshot attached to this order.'
        : 'No payment receipt attached to this order.',
    });
    return;
  }

  let resolvedPath: string | null = null;
  const raw = order.target_proof;
  if (raw.startsWith('private:')) {
    const filename = path.basename(raw.slice('private:'.length));
    const candidate = path.resolve(privateProofsDir, filename);
    if (candidate.startsWith(privateProofsDir + path.sep)) {
      resolvedPath = candidate;
    }
  } else if (raw.startsWith('/uploads/')) {
    const filename = path.basename(raw.slice('/uploads/'.length));
    const candidate = path.resolve(uploadDir, filename);
    if (candidate.startsWith(uploadDir + path.sep)) {
      resolvedPath = candidate;
    }
  } else if (raw.startsWith('/assets/')) {
    const assetsDir = path.join(process.cwd(), 'public', 'assets');
    const rel = raw.slice('/assets/'.length).replace(/^\/+/, '');
    const candidate = path.resolve(assetsDir, rel);
    if (candidate.startsWith(assetsDir + path.sep)) {
      resolvedPath = candidate;
    }
  }

  if (!resolvedPath || !fs.existsSync(resolvedPath)) {
    res.status(404).json({ error: 'Payment receipt file not found on secure storage.' });
    return;
  }

  const fileBuf = fs.readFileSync(resolvedPath);
  const detected = detectSafeImageMime(fileBuf);
  if (!detected) {
    res.status(415).json({ error: 'Stored receipt failed media validation.' });
    return;
  }

  if (isAdmin && variant === 'proof') {
    await logPaymentAudit({
      orderId: order.id,
      actorUserId: req.user!.id,
      actorName: req.user!.name,
      actorRole: req.user!.role,
      action: 'proof_viewed',
      paymentMethod: order.payment_method,
      paymentReference: order.payment_reference,
      amountEtb: Number(order.total_amount || 0),
      note: 'Admin inspected private payment receipt',
      ipAddress: getClientIp(req),
    });
  }

  res.setHeader('Content-Type', detected.mime);
  res.setHeader('Cache-Control', 'private, no-store, no-cache, must-revalidate');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Content-Disposition', 'inline');
  res.send(fileBuf);
}

app.get('/api/orders/:id/proof', authenticateToken, async (req: AuthedRequest, res) => {
  await serveOrderProofFile(req, res, Number(req.params.id), 'proof');
});

app.get('/api/orders/:id/rejection-proof', authenticateToken, async (req: AuthedRequest, res) => {
  await serveOrderProofFile(req, res, Number(req.params.id), 'rejection_proof');
});

app.get('/api/user/orders', authenticateToken, async (req: AuthedRequest, res) => {
  const orders = await db.all<Record<string, unknown>>(
    `SELECT o.*, a.label AS address_label, a.city, a.subcity_region, a.specific_address
     FROM orders o
     JOIN addresses a ON o.address_id = a.id
     WHERE o.user_id = ?
     ORDER BY o.id DESC`,
    req.user!.id
  );

  const enriched = await Promise.all(
    orders.map(async (o) => {
      const items = await db.all<Record<string, unknown>>(
        `SELECT oi.*, p.name_en AS product_name, p.main_image,
                COALESCE(s.shop_name, u_seller.name) AS seller_name,
                d.id AS delivery_id, d.agent_id, d.status AS delivery_status,
                u_agent.name AS agent_name, u_agent.phone AS agent_phone,
                sp.escrow_status, sp.payout_reference, sp.released_at
         FROM order_items oi
         JOIN products p ON oi.product_id = p.id
         JOIN users u_seller ON p.seller_id = u_seller.id
         LEFT JOIN shops s ON s.owner_user_id = p.seller_id
         LEFT JOIN deliveries d ON d.order_item_id = oi.id
         LEFT JOIN users u_agent ON d.agent_id = u_agent.id
         LEFT JOIN seller_payouts sp ON sp.order_item_id = oi.id
         WHERE oi.order_id = ?`,
        Number(o.id)
      );

      const withEvents = await Promise.all(
        items.map(async (it) => ({
          ...it,
          events: await db.all(
            `SELECT * FROM delivery_events WHERE order_item_id = ? ORDER BY id ASC`,
            Number(it.id)
          ),
        }))
      );
      const smsLogs = await db.all(
        `SELECT * FROM sms_logs
         WHERE order_id = ? AND recipient_role = 'customer'
         ORDER BY id DESC`,
        Number(o.id)
      );
      return {
        ...o,
        proof_image: o.proof_image ? `/api/orders/${Number(o.id)}/proof` : null,
        rejection_proof_image: o.rejection_proof_image ? `/api/orders/${Number(o.id)}/rejection-proof` : null,
        has_proof: Boolean(o.proof_image),
        items: withEvents,
        sms_logs: smsLogs,
      };
    })
  );

  res.json(enriched);
});

app.get('/api/orders/:id/items', authenticateToken, async (req: AuthedRequest, res) => {
  const orderId = Number(req.params.id);
  const order = await db.get<{ id: number; user_id: number }>(
    `SELECT id, user_id FROM orders WHERE id = ?`,
    orderId
  );
  if (!order) {
    res.status(404).json({ error: 'Order not found.' });
    return;
  }

  let items = await db.all<Record<string, unknown>>(
    `SELECT oi.*, p.name_en AS product_name, p.main_image, p.seller_id,
            COALESCE(s.shop_name, u_seller.name) AS seller_name,
            d.id AS delivery_id, d.agent_id, d.status AS delivery_status,
            u_agent.name AS agent_name, u_agent.phone AS agent_phone,
            sp.escrow_status, sp.payout_reference, sp.released_at
     FROM order_items oi
     JOIN products p ON oi.product_id = p.id
     JOIN users u_seller ON p.seller_id = u_seller.id
     LEFT JOIN shops s ON s.owner_user_id = p.seller_id
     LEFT JOIN deliveries d ON d.order_item_id = oi.id
     LEFT JOIN users u_agent ON d.agent_id = u_agent.id
     LEFT JOIN seller_payouts sp ON sp.order_item_id = oi.id
     WHERE oi.order_id = ?`,
    orderId
  );

  const isAdmin = req.user!.role === 'admin';
  const isAgent = req.user!.role === 'agent';
  const isBuyer = order.user_id === req.user!.id;
  let maskSellerEvents = false;

  if (isAdmin) {
    // Full visibility
  } else if (isAgent) {
    items = items.filter((i) => Number(i.agent_id) === req.user!.id);
  } else if (!isBuyer) {
    const sellerItems = items.filter((i) => Number(i.seller_id) === req.user!.id);
    if (sellerItems.length === 0) {
      res.status(403).json({ error: 'Not authorized to view this order.' });
      return;
    }
    items = sellerItems.map((i) => ({ ...i, secret_code: null }));
    maskSellerEvents = true;
  }

  const enriched = await Promise.all(
    items.map(async (it) => {
      const rawEvents = await db.all<Record<string, unknown>>(
        `SELECT * FROM delivery_events WHERE order_item_id = ? ORDER BY id ASC`,
        Number(it.id)
      );
      const safeEvents = maskSellerEvents
        ? rawEvents.map((ev) => ({
            ...ev,
            actor_name: ev.actor_role === 'customer' ? 'Protected Buyer' : ev.actor_name,
            message:
              ev.event_type === 'on_the_way'
                ? 'Agent is en route to buyer (destination address protected)'
                : ev.message,
          }))
        : rawEvents;
      return {
        ...it,
        events: safeEvents,
      };
    })
  );
  res.json(enriched);
});

app.post('/api/order-items/:itemId/accept', authenticateToken, async (req: AuthedRequest, res) => {
  const itemId = Number(req.params.itemId);
  const row = await db.get<{
    id: number;
    order_id: number;
    user_id: number;
    delivery_handler: string;
    item_status: string;
    buyer_accepted: number;
    secret_code: string | null;
    agent_id: number | null;
  }>(
    `SELECT oi.*, o.user_id, d.agent_id
     FROM order_items oi
     JOIN orders o ON oi.order_id = o.id
     LEFT JOIN deliveries d ON d.order_item_id = oi.id
     WHERE oi.id = ?`,
    itemId
  );

  if (!row) {
    res.status(404).json({ error: 'Order item not found.' });
    return;
  }
  if (row.user_id !== req.user!.id && req.user!.role !== 'admin') {
    res.status(403).json({ error: 'Only the buyer can accept this delivery.' });
    return;
  }
  if (row.delivery_handler !== 'platform') {
    res.status(400).json({ error: 'Secret handoff codes apply only to platform agent deliveries.' });
    return;
  }
  if (!['assigned', 'picked_up', 'on_the_way'].includes(row.item_status)) {
    res.status(400).json({ error: `Cannot accept delivery when status is ${row.item_status}.` });
    return;
  }

  const code = row.secret_code || generateSecretCode();
  await db.run(`UPDATE order_items SET buyer_accepted = 1, secret_code = ? WHERE id = ?`, code, itemId);
  await logDeliveryEvent(
    itemId,
    row.order_id,
    'customer',
    req.user!.name,
    'buyer_accepted',
    'Buyer confirmed readiness and generated 6-character handoff code'
  );
  if (row.agent_id) {
    await createNotification(
      row.agent_id,
      `Buyer Accepted Delivery (#${row.order_id})`,
      `${req.user!.name} generated their verification code. You can now enter it upon handoff.`,
      'delivery',
      'agent'
    );
  }
  broadcastRealtime('delivery:sync', { kind: 'buyer_accepted', orderId: row.order_id, orderItemId: itemId });
  void sendOrderMilestoneTelegram({
    orderId: row.order_id,
    eventType: 'handoff_code',
    secretCode: code,
  }).catch(() => {});
  res.json({ success: true, secret_code: code });
});

app.post('/api/order-items/:itemId/confirm-receipt', authenticateToken, async (req: AuthedRequest, res) => {
  const itemId = Number(req.params.itemId);
  const row = await db.get<{
    id: number;
    order_id: number;
    user_id: number;
    seller_id: number;
    product_name: string;
    delivery_handler: string;
    item_status: string;
  }>(
    `SELECT oi.*, o.user_id, p.seller_id, p.name_en AS product_name
     FROM order_items oi
     JOIN orders o ON oi.order_id = o.id
     JOIN products p ON oi.product_id = p.id
     WHERE oi.id = ?`,
    itemId
  );

  if (!row) {
    res.status(404).json({ error: 'Order item not found.' });
    return;
  }
  if (row.user_id !== req.user!.id && req.user!.role !== 'admin') {
    res.status(403).json({ error: 'Unauthorized.' });
    return;
  }
  const canConfirm =
    (row.delivery_handler === 'seller' && row.item_status === 'shipped') ||
    row.item_status === 'delivered';
  if (!canConfirm) {
    res.status(400).json({ error: 'Only shipped seller-fulfilled or delivered items can be confirmed here.' });
    return;
  }

  try {
    await db.transaction(async (tx) => {
      if (row.item_status !== 'delivered') {
        await tx.run(
          `UPDATE order_items SET item_status = 'delivered', buyer_accepted = 1, delivered_at = CURRENT_TIMESTAMP WHERE id = ?`,
          itemId
        );
        await logDeliveryEvent(
          itemId,
          row.order_id,
          'customer',
          req.user!.name,
          'buyer_confirmed_receipt',
          `Buyer confirmed receipt of ${row.product_name}`,
          tx
        );
      }

      const unlocked = await tx.run(
        `UPDATE seller_payouts
         SET escrow_status = 'ready_for_payout', updated_at = CURRENT_TIMESTAMP
         WHERE order_item_id = ? AND escrow_status = 'held'`,
        itemId
      );

      if (unlocked.changes > 0) {
        await logDeliveryEvent(
          itemId,
          row.order_id,
          'system',
          'iSaw market Escrow',
          'escrow_unlocked',
          `Buyer receipt confirmed — supplier payout moved from Held in Trade Assurance Escrow to Ready for Payout`,
          tx
        );
        await createNotification(
          row.seller_id,
          `Payout Ready for Release (#${row.order_id})`,
          `Buyer confirmed receipt of ${row.product_name}. Your escrow balance is ready for admin payout.`,
          'payment',
          'seller',
          tx
        );
        await notifyAdmins(
          `Seller Payout Ready (#${row.order_id})`,
          `${row.product_name} receipt confirmed. Payout is ready to disburse from Admin Escrow.`,
          'payment',
          'admin',
          tx
        );
      } else {
        await createNotification(
          row.seller_id,
          `Buyer Received Shipment (#${row.order_id})`,
          `Buyer confirmed delivery of ${row.product_name}.`,
          'order',
          'seller',
          tx
        );
      }

      await checkOrderCompletion(row.order_id, tx);
    });
    broadcastRealtime('delivery:sync', { kind: 'buyer_confirmed', orderId: row.order_id, orderItemId: itemId });
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

app.post('/api/orders/:id/cancel', authenticateToken, async (req: AuthedRequest, res) => {
  const orderId = Number(req.params.id);
  const order = await db.get<{
    id: number;
    user_id: number;
    status: string;
    payment_method: string;
    payment_status: string;
  }>(`SELECT id, user_id, status, payment_method, payment_status FROM orders WHERE id = ?`, orderId);

  if (!order) {
    res.status(404).json({ error: 'Order not found.' });
    return;
  }
  if (order.user_id !== req.user!.id && req.user!.role !== 'admin') {
    res.status(403).json({ error: 'Not authorized to cancel this order.' });
    return;
  }
  if (order.status === 'Cancelled' || order.status === 'completed') {
    res.status(400).json({ error: `Cannot cancel an order with status "${order.status}".` });
    return;
  }

  const items = await db.all<{
    id: number;
    product_id: number;
    quantity: number;
    item_status: string;
    delivery_handler: string;
    product_name: string;
    seller_id: number;
    delivery_id: number | null;
    agent_id: number | null;
  }>(
    `SELECT oi.id, oi.product_id, oi.quantity, oi.item_status, oi.delivery_handler,
            p.name_en AS product_name, p.seller_id, d.id AS delivery_id, d.agent_id
     FROM order_items oi
     JOIN products p ON oi.product_id = p.id
     LEFT JOIN deliveries d ON d.order_item_id = oi.id
     WHERE oi.order_id = ?`,
    orderId
  );

  const blocked = items.find((i) =>
    ['picked_up', 'on_the_way', 'pending_approval', 'shipped', 'delivered'].includes(i.item_status)
  );
  if (blocked) {
    res.status(400).json({
      error: `Cannot cancel: "${blocked.product_name}" is already ${blocked.item_status.replace(/_/g, ' ')}.`,
    });
    return;
  }

  try {
    await db.transaction(async (tx) => {
      await tx.run(
        `UPDATE orders
         SET status = 'Cancelled',
             payment_status = CASE
               WHEN payment_status = 'Paid' THEN 'Refunded'
               WHEN payment_status IN ('Pending Verification', 'Unpaid') THEN 'Cancelled'
               ELSE payment_status
             END,
             updated_at = CURRENT_TIMESTAMP
         WHERE id = ?`,
        orderId
      );
      await tx.run(
        `UPDATE seller_payouts
         SET escrow_status = 'refunded', updated_at = CURRENT_TIMESTAMP
         WHERE order_id = ? AND escrow_status IN ('held', 'ready_for_payout')`,
        orderId
      );
      for (const item of items) {
        if (item.item_status === 'cancelled') continue;
        await tx.run(`UPDATE order_items SET item_status = 'cancelled' WHERE id = ?`, item.id);
        await tx.run(`UPDATE products SET stock_qty = stock_qty + ? WHERE id = ?`, item.quantity, item.product_id);
        if (item.delivery_id) {
          await tx.run(`UPDATE deliveries SET status = 'cancelled' WHERE id = ?`, item.delivery_id);
        }
        await logDeliveryEvent(
          item.id,
          orderId,
          req.user!.role,
          req.user!.name,
          'order_cancelled',
          `Order #${orderId} cancelled before pickup/shipment; stock restored`,
          tx
        );
        if (item.agent_id) {
          await createNotification(
            item.agent_id,
            `Delivery Cancelled (#${orderId})`,
            `${item.product_name} order was cancelled before pickup.`,
            'alert',
            'agent',
            tx
          );
        }
        if (item.delivery_handler === 'seller') {
          await createNotification(
            item.seller_id,
            `Order Cancelled (#${orderId})`,
            `${item.product_name} (Qty ${item.quantity}) was cancelled before shipment.`,
            'alert',
            'seller',
            tx
          );
        }
      }
    });
    broadcastRealtime('delivery:sync', { kind: 'order_cancelled', orderId });
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

// ============================================================================
// SELLER HUB
// ============================================================================

app.post(
  '/api/seller/upload-image',
  authenticateToken,
  requireSellerAccess,
  upload.single('image'),
  (req, res) => {
    if (!req.file) {
      res.status(400).json({ error: 'Image file is required.' });
      return;
    }
    res.json({ success: true, url: `/uploads/${req.file.filename}` });
  }
);

app.get('/api/seller/products', authenticateToken, requireSellerAccess, async (req: AuthedRequest, res) => {
  const rows = (await db.all(
    `SELECT * FROM products WHERE seller_id = ? ORDER BY id DESC`,
    req.user!.id
  )) as Array<Record<string, unknown>>;
  const products = await Promise.all(
    rows.map(async (p) => ({
      ...p,
      gallery_images: parseGallery(p.gallery_images as string),
      discounts: await getProductDiscounts(Number(p.id)),
    }))
  );
  res.json(products);
});

app.post('/api/seller/products', authenticateToken, requireSellerAccess, async (req: AuthedRequest, res) => {
  const {
    name_en,
    name_am,
    description_en,
    description_am,
    base_price,
    stock_qty,
    moq,
    unit_label,
    lead_time_days,
    supply_ability,
    condition,
    category,
    main_image,
    gallery_images,
    tiktok_url,
    delivery_type,
    custom_delivery_fee,
    bulk_discounts,
  } = req.body as {
    name_en?: string;
    name_am?: string | null;
    description_en?: string;
    description_am?: string | null;
    base_price?: number;
    stock_qty?: number;
    moq?: number;
    unit_label?: string;
    lead_time_days?: number;
    supply_ability?: string | null;
    condition?: string;
    category?: string;
    main_image?: string;
    gallery_images?: string[];
    tiktok_url?: string | null;
    delivery_type?: string;
    custom_delivery_fee?: number | null;
    bulk_discounts?: BulkDiscountTier[];
  };

  const parsedPrice = Number(base_price);
  if (!name_en?.trim() || !description_en?.trim() || !Number.isFinite(parsedPrice) || parsedPrice <= 0) {
    res.status(400).json({ error: 'Product name, description, and a valid positive price are required.' });
    return;
  }
  const safeMoq = moq !== undefined ? Math.floor(Number(moq)) : 1;
  if (!Number.isFinite(safeMoq) || safeMoq < 1 || safeMoq > 100000) {
    res.status(400).json({ error: 'Minimum Order Quantity (MOQ) must be an integer between 1 and 100,000.' });
    return;
  }
  const safeLeadDays = lead_time_days !== undefined ? Math.floor(Number(lead_time_days)) : 3;
  if (!Number.isFinite(safeLeadDays) || safeLeadDays < 1 || safeLeadDays > 365) {
    res.status(400).json({ error: 'Lead time must be between 1 and 365 days.' });
    return;
  }
  const safeUnitLabel = (unit_label || 'piece').trim().slice(0, 30) || 'piece';

  const isAdminUser = req.user!.role === 'admin';
  if (delivery_type === 'cod_only' && !isAdminUser) {
    res.status(400).json({
      error: 'Cash on Delivery (COD) Only is restricted to Admin Flagship listings.',
    });
    return;
  }
  const allowedCreateTypes = isAdminUser
    ? ['platform', 'free', 'custom', 'cod_only']
    : ['platform', 'free', 'custom'];
  const safeDelType = allowedCreateTypes.includes(delivery_type || '') ? delivery_type! : 'platform';
  const img = main_image?.trim() || '/assets/aistudio/prod_1771365301282_216445571_cc49ca54.webp';
  if (!isSafeImageUrl(img)) {
    res.status(400).json({ error: 'Invalid primary image URL.' });
    return;
  }
  const rawGallery = Array.isArray(gallery_images)
    ? gallery_images.map((g) => String(g).trim()).filter(Boolean)
    : [];
  if (rawGallery.some((g) => !isSafeImageUrl(g))) {
    res.status(400).json({ error: 'Invalid gallery image URL.' });
    return;
  }
  const tikTokCheck = normalizeTikTokUrl(tiktok_url);
  if (!tikTokCheck.valid) {
    res.status(400).json({
      error: 'Enter a valid TikTok URL (e.g. https://www.tiktok.com/@shop/video/...).',
    });
    return;
  }
  const galleryList = rawGallery.length > 0 ? Array.from(new Set([img, ...rawGallery])) : [img];
  const userShop = await getUserShop(req.user!.id);

  const result = await db.run(
    `INSERT INTO products (seller_id, shop_id, name_en, name_am, description_en, description_am, base_price, stock_qty, moq, unit_label, lead_time_days, supply_ability, \`condition\`, category, main_image, gallery_images, tiktok_url, delivery_type, custom_delivery_fee, is_active)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`,
    req.user!.id,
    userShop ? userShop.id : null,
    name_en.trim(),
    name_am?.trim() || null,
    description_en.trim(),
    description_am?.trim() || null,
    parsedPrice,
    Math.max(0, Math.floor(Number(stock_qty) || 10)),
    safeMoq,
    safeUnitLabel,
    safeLeadDays,
    supply_ability?.trim() || null,
    condition?.trim() || 'New',
    category?.trim() || 'Electronics',
    img,
    JSON.stringify(galleryList),
    tikTokCheck.value,
    safeDelType,
    safeDelType === 'custom' ? Math.max(0, Number(custom_delivery_fee) || 0) : null
  );
  const productId = Number(result.lastInsertRowid);

  if (Array.isArray(bulk_discounts)) {
    for (const d of bulk_discounts) {
      const minQty = Number(d.min_qty);
      const discPct = Number(d.discount_percent);
      const maxQty = d.max_qty != null && Number(d.max_qty) > 0 ? Number(d.max_qty) : null;
      if (minQty >= 2 && discPct > 0 && discPct <= 80) {
        await db.run(
          `INSERT INTO product_bulk_discounts (product_id, min_qty, max_qty, discount_percent) VALUES (?, ?, ?, ?)`,
          productId,
          minQty,
          maxQty,
          discPct
        );
      }
    }
  }

  broadcastRealtime('delivery:sync', { kind: 'catalog_updated', productId });
  res.json({ success: true, product_id: productId });
});

app.patch('/api/seller/products/:id', authenticateToken, requireSellerAccess, async (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  const prod = (await db.get(`SELECT * FROM products WHERE id = ?`, id)) as
    | {
        id: number;
        seller_id: number;
        shop_id: number | null;
        name_en: string;
        name_am: string | null;
        description_en: string;
        description_am: string | null;
        base_price: number;
        stock_qty: number;
        moq: number;
        unit_label: string;
        lead_time_days: number;
        supply_ability: string | null;
        condition: string;
        category: string;
        main_image: string;
        gallery_images: string;
        tiktok_url: string | null;
        delivery_type: string;
        custom_delivery_fee: number | null;
        is_active: number;
      }
    | undefined;
  if (!prod) {
    res.status(404).json({ error: 'Product not found.' });
    return;
  }
  if (prod.seller_id !== req.user!.id && req.user!.role !== 'admin') {
    res.status(403).json({ error: 'Unauthorized.' });
    return;
  }
  const {
    name_en,
    name_am,
    description_en,
    description_am,
    condition,
    category,
    main_image,
    gallery_images,
    tiktok_url,
    delivery_type,
    custom_delivery_fee,
    stock_qty,
    base_price,
    moq,
    unit_label,
    lead_time_days,
    supply_ability,
    is_active,
    bulk_discounts,
  } = req.body as {
    name_en?: string;
    name_am?: string | null;
    description_en?: string;
    description_am?: string | null;
    condition?: string;
    category?: string;
    main_image?: string;
    gallery_images?: string[];
    tiktok_url?: string | null;
    delivery_type?: string;
    custom_delivery_fee?: number | null;
    stock_qty?: number;
    base_price?: number;
    moq?: number;
    unit_label?: string;
    lead_time_days?: number;
    supply_ability?: string | null;
    is_active?: number;
    bulk_discounts?: BulkDiscountTier[];
  };

  if (base_price !== undefined && (!Number.isFinite(Number(base_price)) || Number(base_price) <= 0)) {
    res.status(400).json({ error: 'Base price must be greater than zero.' });
    return;
  }
  const nextMoq = moq !== undefined ? Math.floor(Number(moq)) : Math.max(1, Number(prod.moq) || 1);
  if (!Number.isFinite(nextMoq) || nextMoq < 1 || nextMoq > 100000) {
    res.status(400).json({ error: 'MOQ must be between 1 and 100,000.' });
    return;
  }
  const nextLeadDays =
    lead_time_days !== undefined ? Math.floor(Number(lead_time_days)) : Math.max(1, Number(prod.lead_time_days) || 3);
  if (!Number.isFinite(nextLeadDays) || nextLeadDays < 1 || nextLeadDays > 365) {
    res.status(400).json({ error: 'Lead time must be between 1 and 365 days.' });
    return;
  }
  const nextUnitLabel =
    unit_label !== undefined ? unit_label.trim().slice(0, 30) || 'piece' : prod.unit_label || 'piece';

  const ownerRow = (await db.get(`SELECT role FROM users WHERE id = ?`, prod.seller_id)) as
    | { role: string }
    | undefined;
  const isAdminListing = req.user!.role === 'admin' && ownerRow?.role === 'admin';

  if (delivery_type === 'cod_only' && !isAdminListing) {
    res.status(400).json({
      error:
        req.user!.role !== 'admin'
          ? 'Cash on Delivery (COD) Only is restricted to Admin Flagship listings.'
          : 'Cash on Delivery (COD) Only cannot be applied to a third-party shop product.',
    });
    return;
  }

  const allowedUpdateTypes = isAdminListing
    ? ['platform', 'free', 'custom', 'cod_only']
    : ['platform', 'free', 'custom'];
  const nextDelType =
    delivery_type && allowedUpdateTypes.includes(delivery_type) ? delivery_type : prod.delivery_type;
  const nextCustomFee =
    nextDelType === 'custom'
      ? custom_delivery_fee !== undefined
        ? Math.max(0, Number(custom_delivery_fee) || 0)
        : prod.custom_delivery_fee ?? 0
      : null;

  const nextMainImg = main_image?.trim() || prod.main_image;
  if (!isSafeImageUrl(nextMainImg)) {
    res.status(400).json({ error: 'Invalid primary image URL.' });
    return;
  }
  let nextGalleryJson = prod.gallery_images;
  if (Array.isArray(gallery_images)) {
    const cleanGallery = gallery_images.map((g) => String(g).trim()).filter(Boolean);
    if (cleanGallery.some((g) => !isSafeImageUrl(g))) {
      res.status(400).json({ error: 'Invalid gallery image URL.' });
      return;
    }
    nextGalleryJson = JSON.stringify(Array.from(new Set([nextMainImg, ...cleanGallery])));
  }
  let nextTikTokUrl = prod.tiktok_url ?? null;
  if (tiktok_url !== undefined) {
    const tikTokCheck = normalizeTikTokUrl(tiktok_url);
    if (!tikTokCheck.valid) {
      res.status(400).json({
        error: 'Enter a valid TikTok URL (e.g. https://www.tiktok.com/@shop/video/...).',
      });
      return;
    }
    nextTikTokUrl = tikTokCheck.value;
  }
  const ownerShop = await getUserShop(prod.seller_id);
  const nextShopId = prod.shop_id ?? ownerShop?.id ?? null;

  await db.run(
    `UPDATE products
     SET shop_id = ?,
         name_en = ?,
         name_am = ?,
         description_en = ?,
         description_am = ?,
         \`condition\` = ?,
         category = ?,
         main_image = ?,
         gallery_images = ?,
         tiktok_url = ?,
         delivery_type = ?,
         custom_delivery_fee = ?,
         stock_qty = ?,
         base_price = ?,
         moq = ?,
         unit_label = ?,
         lead_time_days = ?,
         supply_ability = ?,
         is_active = ?
     WHERE id = ?`,
    nextShopId,
    name_en?.trim() || prod.name_en,
    name_am !== undefined ? (name_am?.trim() || null) : prod.name_am,
    description_en?.trim() || prod.description_en,
    description_am !== undefined ? (description_am?.trim() || null) : prod.description_am,
    condition?.trim() || prod.condition,
    category?.trim() || prod.category,
    nextMainImg,
    nextGalleryJson,
    nextTikTokUrl,
    nextDelType,
    nextCustomFee,
    stock_qty !== undefined ? Math.max(0, Math.floor(Number(stock_qty))) : prod.stock_qty,
    base_price !== undefined ? Number(base_price) : prod.base_price,
    nextMoq,
    nextUnitLabel,
    nextLeadDays,
    supply_ability !== undefined ? (supply_ability?.trim() || null) : prod.supply_ability,
    is_active !== undefined ? (Number(is_active) ? 1 : 0) : prod.is_active,
    id
  );

  if (Array.isArray(bulk_discounts)) {
    await db.run(`DELETE FROM product_bulk_discounts WHERE product_id = ?`, id);
    for (const d of bulk_discounts) {
      const minQty = Number(d.min_qty);
      const discPct = Number(d.discount_percent);
      const maxQty = d.max_qty != null && Number(d.max_qty) > 0 ? Number(d.max_qty) : null;
      if (minQty >= 2 && discPct > 0 && discPct <= 80) {
        await db.run(
          `INSERT INTO product_bulk_discounts (product_id, min_qty, max_qty, discount_percent) VALUES (?, ?, ?, ?)`,
          id,
          minQty,
          maxQty,
          discPct
        );
      }
    }
  }

  broadcastRealtime('delivery:sync', { kind: 'catalog_updated', productId: id });
  res.json({ success: true });
});

app.get('/api/seller/orders', authenticateToken, requireSellerAccess, async (req: AuthedRequest, res) => {
  const isNonAdminSeller = req.user!.role !== 'admin';
  const orders = (await db.all(
    `SELECT DISTINCT o.id, o.items_total, o.delivery_total, o.total_amount,
            o.payment_method, o.payment_status, o.status, o.created_at,
            u.name AS buyer_name, u.phone AS buyer_phone,
            a.city, a.subcity_region, a.specific_address, a.landmark
     FROM orders o
     JOIN order_items oi ON oi.order_id = o.id
     JOIN products p ON oi.product_id = p.id
     JOIN users u ON o.user_id = u.id
     JOIN addresses a ON o.address_id = a.id
     WHERE p.seller_id = ?
     ORDER BY o.id DESC`,
    req.user!.id
  )) as Array<Record<string, unknown>>;

  const enriched = await Promise.all(
    orders.map(async (o) => {
      const rawItems = (await db.all(
        `SELECT oi.*, p.name_en AS product_name, p.main_image,
                d.id AS delivery_id, d.status AS delivery_status,
                u_agent.name AS agent_name
         FROM order_items oi
         JOIN products p ON oi.product_id = p.id
         LEFT JOIN deliveries d ON d.order_item_id = oi.id
         LEFT JOIN users u_agent ON d.agent_id = u_agent.id
         WHERE oi.order_id = ? AND p.seller_id = ?`,
        Number(o.id),
        req.user!.id
      )) as Array<Record<string, unknown>>;

      const items = rawItems.map((it) => ({
        ...it,
        secret_code: null,
      }));

      if (isNonAdminSeller) {
        return {
          id: o.id,
          items_total: o.items_total,
          delivery_total: o.delivery_total,
          total_amount: o.total_amount,
          payment_method: o.payment_method,
          payment_status: o.payment_status,
          status: o.status,
          created_at: o.created_at,
          city: o.city,
          subcity_region: o.subcity_region,
          buyer_name: 'Protected Buyer',
          buyer_phone: 'Hidden (Anti-Bypass)',
          specific_address: 'Protected — Delivered by iSaw market Fleet',
          landmark: null,
          privacy_protected: true,
          items,
        };
      }

      return {
        ...o,
        privacy_protected: false,
        items,
      };
    })
  );

  res.json(enriched);
});

app.get('/api/seller/analytics', authenticateToken, requireSellerAccess, async (req: AuthedRequest, res) => {
  const rawDays = Number(req.query.days);
  const days = [7, 14, 30, 90].includes(rawDays) ? rawDays : 14;

  const endDateObj = new Date();
  const endDateStr = endDateObj.toISOString().slice(0, 10);
  const startDateObj = new Date(endDateObj.getTime() - (days - 1) * 86400000);
  const startDateStr = startDateObj.toISOString().slice(0, 10);

  const rows = (await db.all(
    `SELECT oi.id AS item_id,
            oi.order_id,
            oi.product_id,
            oi.quantity,
            oi.price_at_purchase,
            oi.item_status,
            p.name_en AS product_name,
            p.category,
            p.stock_qty,
            o.payment_method,
            o.created_at
     FROM order_items oi
     JOIN orders o ON oi.order_id = o.id
     JOIN products p ON oi.product_id = p.id
     WHERE p.seller_id = ?
     ORDER BY o.created_at ASC, oi.id ASC`,
    req.user!.id
  )) as Array<{
    item_id: number;
    order_id: number;
    product_id: number;
    quantity: number;
    price_at_purchase: number;
    item_status: string;
    product_name: string;
    category: string;
    stock_qty: number;
    payment_method: 'COD' | 'Telebirr' | 'CBE';
    created_at: string;
  }>;

  const productStats = (await db.get(
    `SELECT COUNT(*) AS total_products,
            SUM(CASE WHEN is_active = 1 THEN 1 ELSE 0 END) AS active_products,
            SUM(CASE WHEN is_active = 1 AND stock_qty <= 3 THEN 1 ELSE 0 END) AS low_stock_count
     FROM products
     WHERE seller_id = ?`,
    req.user!.id
  )) as {
    total_products: number;
    active_products: number | null;
    low_stock_count: number | null;
  };

  const IN_FLEET_STATUSES = new Set([
    'unassigned',
    'assigned',
    'picked_up',
    'on_the_way',
    'pending_approval',
    'shipped',
  ]);

  const mapStatusBucket = (
    itemStatus: string
  ): 'awaiting_payment' | 'waiting_seller_shipment' | 'in_fleet' | 'delivered' | 'cancelled' => {
    if (itemStatus === 'awaiting_payment') return 'awaiting_payment';
    if (itemStatus === 'waiting_seller_shipment') return 'waiting_seller_shipment';
    if (itemStatus === 'delivered') return 'delivered';
    if (itemStatus === 'cancelled') return 'cancelled';
    if (IN_FLEET_STATUSES.has(itemStatus)) return 'in_fleet';
    return 'in_fleet';
  };

  const formatDayLabel = (isoDate: string) => {
    const dt = new Date(`${isoDate}T00:00:00Z`);
    return dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
  };

  // Pre-seed continuous daily buckets across the window
  const dayMap = new Map<
    string,
    {
      date: string;
      label: string;
      sales_etb: number;
      delivered_etb: number;
      pending_etb: number;
      orderIds: Set<number>;
      pendingOrderIds: Set<number>;
      deliveredOrderIds: Set<number>;
      need_to_pack: number;
      awaiting_payment: number;
      in_fleet: number;
      cancelled_orders: number;
      units_sold: number;
    }
  >();

  for (let i = 0; i < days; i++) {
    const d = new Date(startDateObj.getTime() + i * 86400000);
    const iso = d.toISOString().slice(0, 10);
    dayMap.set(iso, {
      date: iso,
      label: formatDayLabel(iso),
      sales_etb: 0,
      delivered_etb: 0,
      pending_etb: 0,
      orderIds: new Set<number>(),
      pendingOrderIds: new Set<number>(),
      deliveredOrderIds: new Set<number>(),
      need_to_pack: 0,
      awaiting_payment: 0,
      in_fleet: 0,
      cancelled_orders: 0,
      units_sold: 0,
    });
  }

  let grossSales = 0;
  let deliveredRevenue = 0;
  let pendingEscrowRevenue = 0;
  let unitsSold = 0;
  const windowOrderIds = new Set<number>();
  const allTimeOrderIds = new Set<number>();

  // Track live current pipeline across all open seller orders so pending counts match Shipment Queue
  const livePendingOrderIds = new Set<number>();
  let liveAwaitingPaymentCount = 0;
  let liveNeedToPackCount = 0;
  let liveInFleetCount = 0;

  let windowDeliveredCount = 0;
  let windowCancelledCount = 0;

  const statusAgg: Record<
    'awaiting_payment' | 'waiting_seller_shipment' | 'in_fleet' | 'delivered' | 'cancelled',
    { count: number; revenue_etb: number }
  > = {
    awaiting_payment: { count: 0, revenue_etb: 0 },
    waiting_seller_shipment: { count: 0, revenue_etb: 0 },
    in_fleet: { count: 0, revenue_etb: 0 },
    delivered: { count: 0, revenue_etb: 0 },
    cancelled: { count: 0, revenue_etb: 0 },
  };

  const paymentAgg: Record<'Telebirr' | 'CBE' | 'COD', { orderIds: Set<number>; revenue_etb: number }> = {
    Telebirr: { orderIds: new Set(), revenue_etb: 0 },
    CBE: { orderIds: new Set(), revenue_etb: 0 },
    COD: { orderIds: new Set(), revenue_etb: 0 },
  };

  const productAgg = new Map<
    number,
    {
      product_id: number;
      name_en: string;
      category: string;
      stock_qty: number;
      units_sold: number;
      pending_units: number;
      orderIds: Set<number>;
      revenue_etb: number;
    }
  >();

  for (const row of rows) {
    allTimeOrderIds.add(row.order_id);
    const bucket = mapStatusBucket(row.item_status);
    const lineRev = Math.round(row.price_at_purchase * row.quantity * 100) / 100;

    if (bucket === 'awaiting_payment') {
      liveAwaitingPaymentCount += 1;
      livePendingOrderIds.add(row.order_id);
    } else if (bucket === 'waiting_seller_shipment') {
      liveNeedToPackCount += 1;
      livePendingOrderIds.add(row.order_id);
    } else if (bucket === 'in_fleet') {
      liveInFleetCount += 1;
      livePendingOrderIds.add(row.order_id);
    }

    const rowDate = String(row.created_at || '').slice(0, 10);
    const inWindow = rowDate >= startDateStr && rowDate <= endDateStr;
    if (!inWindow) continue;

    statusAgg[bucket].count += 1;
    statusAgg[bucket].revenue_etb = Math.round((statusAgg[bucket].revenue_etb + lineRev) * 100) / 100;

    if (bucket === 'cancelled') {
      windowCancelledCount += 1;
    } else {
      windowOrderIds.add(row.order_id);
      grossSales = Math.round((grossSales + lineRev) * 100) / 100;
      unitsSold += row.quantity;

      if (bucket === 'delivered') {
        deliveredRevenue = Math.round((deliveredRevenue + lineRev) * 100) / 100;
        windowDeliveredCount += 1;
      } else {
        pendingEscrowRevenue = Math.round((pendingEscrowRevenue + lineRev) * 100) / 100;
      }

      const methodKey = row.payment_method === 'Telebirr' || row.payment_method === 'CBE' ? row.payment_method : 'COD';
      paymentAgg[methodKey].orderIds.add(row.order_id);
      paymentAgg[methodKey].revenue_etb = Math.round((paymentAgg[methodKey].revenue_etb + lineRev) * 100) / 100;

      const existingProd = productAgg.get(row.product_id) || {
        product_id: row.product_id,
        name_en: row.product_name,
        category: row.category,
        stock_qty: row.stock_qty,
        units_sold: 0,
        pending_units: 0,
        orderIds: new Set<number>(),
        revenue_etb: 0,
      };
      existingProd.units_sold += row.quantity;
      if (bucket !== 'delivered') existingProd.pending_units += row.quantity;
      existingProd.orderIds.add(row.order_id);
      existingProd.revenue_etb = Math.round((existingProd.revenue_etb + lineRev) * 100) / 100;
      productAgg.set(row.product_id, existingProd);
    }

    const dayBucket = dayMap.get(rowDate);
    if (dayBucket) {
      if (bucket === 'cancelled') {
        dayBucket.cancelled_orders += 1;
      } else {
        dayBucket.orderIds.add(row.order_id);
        dayBucket.sales_etb = Math.round((dayBucket.sales_etb + lineRev) * 100) / 100;
        dayBucket.units_sold += row.quantity;
        if (bucket === 'delivered') {
          dayBucket.delivered_etb = Math.round((dayBucket.delivered_etb + lineRev) * 100) / 100;
          dayBucket.deliveredOrderIds.add(row.order_id);
        } else {
          dayBucket.pending_etb = Math.round((dayBucket.pending_etb + lineRev) * 100) / 100;
          dayBucket.pendingOrderIds.add(row.order_id);
          if (bucket === 'awaiting_payment') dayBucket.awaiting_payment += 1;
          else if (bucket === 'waiting_seller_shipment') dayBucket.need_to_pack += 1;
          else if (bucket === 'in_fleet') dayBucket.in_fleet += 1;
        }
      }
    }
  }

  const dailySeries = Array.from(dayMap.values()).map((d) => ({
    date: d.date,
    label: d.label,
    sales_etb: d.sales_etb,
    delivered_etb: d.delivered_etb,
    pending_etb: d.pending_etb,
    total_orders: d.orderIds.size,
    pending_orders: d.pendingOrderIds.size,
    need_to_pack: d.need_to_pack,
    awaiting_payment: d.awaiting_payment,
    in_fleet: d.in_fleet,
    delivered_orders: d.deliveredOrderIds.size,
    cancelled_orders: d.cancelled_orders,
    units_sold: d.units_sold,
  }));

  const statusBreakdown = [
    { key: 'awaiting_payment', label: 'Awaiting Payment Gate', ...statusAgg.awaiting_payment },
    { key: 'waiting_seller_shipment', label: 'Need to Pack', ...statusAgg.waiting_seller_shipment },
    { key: 'in_fleet', label: 'In Fleet Transit', ...statusAgg.in_fleet },
    { key: 'delivered', label: 'Delivered', ...statusAgg.delivered },
    { key: 'cancelled', label: 'Cancelled', ...statusAgg.cancelled },
  ];

  const paymentBreakdown = (['Telebirr', 'CBE', 'COD'] as const).map((method) => ({
    method,
    orders: paymentAgg[method].orderIds.size,
    revenue_etb: paymentAgg[method].revenue_etb,
  }));

  const topProducts = Array.from(productAgg.values())
    .sort((a, b) => b.revenue_etb - a.revenue_etb)
    .slice(0, 5)
    .map((p) => ({
      product_id: p.product_id,
      name_en: p.name_en,
      category: p.category,
      stock_qty: p.stock_qty,
      units_sold: p.units_sold,
      pending_units: p.pending_units,
      order_count: p.orderIds.size,
      revenue_etb: p.revenue_etb,
    }));

  const totalWindowItems =
    statusAgg.awaiting_payment.count +
    statusAgg.waiting_seller_shipment.count +
    statusAgg.in_fleet.count +
    windowDeliveredCount;
  const fulfillmentRate =
    totalWindowItems > 0 ? Math.round((windowDeliveredCount / totalWindowItems) * 100) : 0;

  res.json({
    days,
    start_date: startDateStr,
    end_date: endDateStr,
    summary: {
      gross_sales: grossSales,
      delivered_revenue: deliveredRevenue,
      pending_escrow_revenue: pendingEscrowRevenue,
      total_orders: windowOrderIds.size,
      pending_orders_count: livePendingOrderIds.size,
      awaiting_payment_count: liveAwaitingPaymentCount,
      need_to_pack_count: liveNeedToPackCount,
      in_fleet_count: liveInFleetCount,
      delivered_count: windowDeliveredCount,
      cancelled_count: windowCancelledCount,
      units_sold: unitsSold,
      avg_order_value: windowOrderIds.size > 0 ? Math.round(grossSales / windowOrderIds.size) : 0,
      fulfillment_rate: fulfillmentRate,
      all_time_orders: allTimeOrderIds.size,
      active_products_count: Number(productStats?.active_products || 0),
      low_stock_count: Number(productStats?.low_stock_count || 0),
    },
    daily_series: dailySeries,
    status_breakdown: statusBreakdown,
    payment_breakdown: paymentBreakdown,
    top_products: topProducts,
  });
});

app.get('/api/seller/payouts', authenticateToken, requireSellerAccess, async (req: AuthedRequest, res) => {
  const sellerId = req.user!.id;
  const shop = await getUserShop(sellerId);

  const payouts = (await db.all(
    `SELECT sp.*,
            oi.quantity, oi.price_at_purchase, oi.item_status,
            p.name_en AS product_name, p.main_image,
            o.payment_method AS order_payment_method,
            o.created_at AS order_created_at,
            u_admin.name AS released_by_name
     FROM seller_payouts sp
     JOIN order_items oi ON sp.order_item_id = oi.id
     JOIN products p ON oi.product_id = p.id
     JOIN orders o ON sp.order_id = o.id
     LEFT JOIN users u_admin ON sp.released_by_admin_id = u_admin.id
     WHERE sp.seller_id = ?
     ORDER BY sp.id DESC`,
    sellerId
  )) as Array<{
    id: number;
    order_item_id: number;
    order_id: number;
    escrow_status: string;
    net_payout_amount: number;
  }>;

  let heldAmount = 0;
  let heldCount = 0;
  let readyAmount = 0;
  let readyCount = 0;
  let paidAmount = 0;
  let paidCount = 0;
  let refundedAmount = 0;

  for (const row of payouts) {
    const amt = Number(row.net_payout_amount || 0);
    if (row.escrow_status === 'held') {
      heldAmount += amt;
      heldCount += 1;
    } else if (row.escrow_status === 'ready_for_payout') {
      readyAmount += amt;
      readyCount += 1;
    } else if (row.escrow_status === 'paid') {
      paidAmount += amt;
      paidCount += 1;
    } else if (row.escrow_status === 'refunded') {
      refundedAmount += amt;
    }
  }

  res.json({
    payout_account: {
      payout_method: shop?.payout_method || null,
      payout_account_number: shop?.payout_account_number || null,
      payout_account_name: shop?.payout_account_name || null,
    },
    summary: {
      held_amount: heldAmount,
      held_count: heldCount,
      ready_amount: readyAmount,
      ready_count: readyCount,
      paid_amount: paidAmount,
      paid_count: paidCount,
      refunded_amount: refundedAmount,
    },
    payouts,
  });
});

app.patch('/api/seller/payout-account', authenticateToken, requireSellerAccess, async (req: AuthedRequest, res) => {
  const shop = await getUserShop(req.user!.id);
  if (!shop) {
    res.status(404).json({ error: 'Create your shop first before saving a payout destination.' });
    return;
  }

  const { payout_method, payout_account_number, payout_account_name } = req.body as {
    payout_method?: string;
    payout_account_number?: string;
    payout_account_name?: string;
  };

  const dest = validatePayoutDestination(payout_method, payout_account_number, payout_account_name);
  if (dest.error) {
    res.status(400).json({ error: dest.error });
    return;
  }

  await db.run(
    `UPDATE shops
     SET payout_method = ?, payout_account_number = ?, payout_account_name = ?, updated_at = CURRENT_TIMESTAMP
     WHERE id = ?`,
    dest.method,
    dest.accountNumber,
    dest.accountName,
    shop.id
  );

  const updatedShop = (await getUserShop(req.user!.id))!;
  const updatedUser = (await db.get(
    `SELECT id, name, phone, email, role, region, pickup_address, is_online, status FROM users WHERE id = ?`,
    req.user!.id
  )) as NonNullable<AuthedRequest['user']>;

  res.json({
    success: true,
    payout_account: {
      payout_method: updatedShop.payout_method,
      payout_account_number: updatedShop.payout_account_number,
      payout_account_name: updatedShop.payout_account_name,
    },
    shop: updatedShop,
    user: { ...updatedUser, shop: updatedShop },
  });
});

app.patch('/api/seller/order-items/:itemId/ready-for-pickup', authenticateToken, requireSellerAccess, async (req: AuthedRequest, res) => {
  const itemId = Number(req.params.itemId);
  const { pickup_address, pickup_note } = req.body as {
    pickup_address?: string;
    pickup_note?: string;
  };

  const item = (await db.get(
    `SELECT oi.*, o.user_id AS buyer_id, o.status AS order_status,
            a.city, a.subcity_region,
            p.seller_id, p.name_en AS product_name,
            COALESCE(s.shop_name, u_seller.name) AS seller_name,
            s.pickup_address AS shop_pickup_address,
            u_seller.pickup_address AS default_pickup_address,
            u_seller.region AS seller_region
     FROM order_items oi
     JOIN orders o ON oi.order_id = o.id
     JOIN addresses a ON o.address_id = a.id
     JOIN products p ON oi.product_id = p.id
     JOIN users u_seller ON p.seller_id = u_seller.id
     LEFT JOIN shops s ON s.owner_user_id = p.seller_id
     WHERE oi.id = ?`,
    itemId
  )) as
    | {
        id: number;
        order_id: number;
        buyer_id: number;
        order_status: string;
        city: string;
        subcity_region: string | null;
        seller_id: number;
        product_name: string;
        seller_name: string;
        shop_pickup_address: string | null;
        default_pickup_address: string | null;
        seller_region: string | null;
        delivery_handler: string;
        delivery_fee: number;
        delivery_region: 'INSIDE_ADDIS' | 'OUTSIDE_ADDIS';
        item_status: string;
      }
    | undefined;

  if (!item) {
    res.status(404).json({ error: 'Order item not found.' });
    return;
  }
  if (item.seller_id !== req.user!.id && req.user!.role !== 'admin') {
    res.status(403).json({ error: 'Unauthorized.' });
    return;
  }
  if (item.order_status === 'Cancelled' || item.item_status === 'cancelled') {
    res.status(400).json({ error: 'Order was cancelled.' });
    return;
  }
  if (item.item_status !== 'waiting_seller_shipment') {
    res.status(400).json({ error: `Item is already in status ${item.item_status}.` });
    return;
  }

  const resolvedPickupAddress =
    pickup_address?.trim() ||
    item.shop_pickup_address ||
    item.default_pickup_address ||
    (item.seller_region ? `${item.seller_region} Storefront` : 'Seller Storefront');

  if (!resolvedPickupAddress) {
    res.status(400).json({ error: 'Enter your store or warehouse pickup address for the fleet agent.' });
    return;
  }

  const exactLoc = isAddisAddress(item.city) ? item.subcity_region : item.city;

  try {
    const txOut = await db.transaction(async (tx) => {
      const agent = await autoAssignAgent(item.delivery_region, exactLoc, tx);
      const nextStatus = agent ? 'assigned' : 'unassigned';

      if (pickup_address?.trim()) {
        await tx.run(`UPDATE users SET pickup_address = ? WHERE id = ?`, pickup_address.trim(), item.seller_id);
        await tx.run(
          `UPDATE shops SET pickup_address = ?, updated_at = CURRENT_TIMESTAMP WHERE owner_user_id = ?`,
          pickup_address.trim(),
          item.seller_id
        );
      }

      await tx.run(
        `UPDATE order_items
         SET delivery_handler = 'platform',
             pickup_source = 'seller',
             seller_pickup_address = ?,
             seller_pickup_note = ?,
             packed_at = CURRENT_TIMESTAMP,
             item_status = ?
         WHERE id = ?`,
        resolvedPickupAddress,
        pickup_note?.trim() || null,
        nextStatus,
        itemId
      );

      const existingDelivery = (await tx.get(`SELECT id FROM deliveries WHERE order_item_id = ?`, itemId)) as
        | { id: number }
        | undefined;

      if (existingDelivery) {
        await tx.run(
          `UPDATE deliveries SET agent_id = ?, status = ?, assigned_at = ? WHERE id = ?`,
          agent ? agent.id : null,
          nextStatus,
          agent ? toDbTimestamp() : null,
          existingDelivery.id
        );
      } else {
        await tx.run(
          `INSERT INTO deliveries (order_item_id, agent_id, delivery_fee, status, assigned_at)
           VALUES (?, ?, ?, ?, ?)`,
          itemId,
          agent ? agent.id : null,
          item.delivery_fee || 0,
          nextStatus,
          agent ? toDbTimestamp() : null
        );
      }

      await logDeliveryEvent(
        itemId,
        item.order_id,
        'seller',
        req.user!.name,
        'seller_ready_for_pickup',
        `Seller packed package and requested iSaw market Fleet pickup from ${resolvedPickupAddress}`,
        tx
      );

      if (agent) {
        await logDeliveryEvent(
          itemId,
          item.order_id,
          'system',
          'iSaw market Dispatch',
          'auto_assigned',
          `Assigned fleet agent ${agent.name} to collect from seller (${resolvedPickupAddress}) and deliver to buyer`,
          tx
        );
        await createNotification(
          agent.id,
          `Seller Pickup Assigned (#${item.order_id})`,
          `Collect ${item.product_name} from ${item.seller_name} (${resolvedPickupAddress}) and deliver to ${item.city}${item.subcity_region ? ', ' + item.subcity_region : ''}.`,
          'delivery',
          'agent',
          tx
        );
        await createNotification(
          item.buyer_id,
          `Fleet Pickup Scheduled (#${item.order_id})`,
          `Seller packed ${item.product_name}. Agent ${agent.name} is assigned to pick it up and deliver with your secret code.`,
          'delivery',
          'track',
          tx
        );
      } else {
        await logDeliveryEvent(
          itemId,
          item.order_id,
          'system',
          'iSaw market Dispatch',
          'unassigned_alert',
          `Seller ready for pickup at ${resolvedPickupAddress}, queued for admin agent assignment`,
          tx
        );
        await notifyAdmins(
          `Seller Pickup Needs Agent (#${item.order_id})`,
          `${item.product_name} ready at ${item.seller_name} (${resolvedPickupAddress}) for delivery to ${item.city}.`,
          'alert',
          'admin',
          tx
        );
        await createNotification(
          item.buyer_id,
          `Order Packed (#${item.order_id})`,
          `Seller packed ${item.product_name}. iSaw market Operations is assigning your delivery agent.`,
          'delivery',
          'track',
          tx
        );
      }

      return { nextStatus, agent };
    });

    broadcastRealtime('delivery:sync', {
      kind: 'seller_ready_for_pickup',
      orderId: item.order_id,
      orderItemId: itemId,
    });
    res.json({
      success: true,
      item_status: txOut.nextStatus,
      pickup_address: resolvedPickupAddress,
      assigned_agent: txOut.agent
        ? { id: txOut.agent.id, name: txOut.agent.name, region: txOut.agent.region }
        : null,
    });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

app.patch('/api/seller/order-items/:itemId/ship', authenticateToken, requireSellerAccess, (_req, res) => {
  res.status(400).json({
    error: 'Direct buyer shipping is disabled to keep buyer addresses protected. Click "Ready for Fleet Pickup" instead.',
  });
});

// ============================================================================
// DELIVERY AGENT CONSOLE
// ============================================================================

app.get('/api/agent/profile', authenticateToken, requireRole('agent', 'admin'), async (req: AuthedRequest, res) => {
  const targetId =
    req.user!.role === 'admin' && req.query.agent_id ? Number(req.query.agent_id) : req.user!.id;
  const targetUser = (await db.get(
    `SELECT id, name, phone, email, role, region, is_online, status FROM users WHERE id = ?`,
    targetId
  )) as AuthedRequest['user'] | undefined;

  const stats = (await db.get(
    `SELECT
       SUM(CASE WHEN status NOT IN ('delivered','cancelled') THEN 1 ELSE 0 END) AS active,
       SUM(CASE WHEN status = 'delivered' THEN 1 ELSE 0 END) AS delivered,
       COUNT(*) AS total,
       COALESCE(SUM(CASE WHEN status = 'delivered' THEN delivery_fee ELSE 0 END), 0) AS total_fees
     FROM deliveries WHERE agent_id = ?`,
    targetId
  )) as { active: number; delivered: number; total: number; total_fees: number };

  res.json({
    ...(targetUser || req.user),
    stats: {
      active: stats.active || 0,
      delivered: stats.delivered || 0,
      total: stats.total || 0,
      total_fees: stats.total_fees || 0,
    },
  });
});

app.patch('/api/agent/profile', authenticateToken, requireRole('agent', 'admin'), async (req: AuthedRequest, res) => {
  const { name, region } = req.body as { name?: string; region?: string };
  if (!name?.trim()) {
    res.status(400).json({ error: 'Name is required.' });
    return;
  }
  await db.run(
    `UPDATE users SET name = ?, region = ? WHERE id = ?`,
    name.trim(),
    region?.trim() || null,
    req.user!.id
  );
  res.json({ success: true, name: name.trim(), region: region?.trim() || null });
});

app.patch('/api/agent/status', authenticateToken, requireRole('agent', 'admin'), async (req: AuthedRequest, res) => {
  const { is_online } = req.body as { is_online?: boolean | number };
  const val = is_online ? 1 : 0;
  await db.run(`UPDATE users SET is_online = ? WHERE id = ?`, val, req.user!.id);
  broadcastRealtime('delivery:sync', { kind: 'agent_status', agentId: req.user!.id });
  res.json({ success: true, is_online: val });
});

app.get('/api/agent/deliveries', authenticateToken, requireRole('agent', 'admin'), async (req: AuthedRequest, res) => {
  const targetId =
    req.user!.role === 'admin' && req.query.agent_id ? Number(req.query.agent_id) : req.user!.id;
  const rows = await db.all(
    `SELECT d.id AS delivery_id, d.order_item_id, d.delivery_fee, d.status AS delivery_status,
            d.agent_submitted_code, d.failed_code_attempts, d.reject_reason, d.reject_note,
            d.assigned_at, d.picked_up_at, d.on_the_way_at, d.approved_at,
            oi.order_id, oi.item_status, oi.delivery_region, oi.buyer_accepted, oi.quantity,
            oi.price_at_purchase, oi.pickup_source, oi.seller_pickup_note,
            COALESCE(oi.seller_pickup_address, s.pickup_address, u_seller.pickup_address, u_seller.region, 'iSaw market Central Hub') AS seller_pickup_address,
            COALESCE(s.shop_name, u_seller.name) AS seller_name, COALESCE(s.contact_phone, u_seller.phone) AS seller_phone,
            o.payment_method, o.payment_status,
            CASE WHEN o.payment_method = 'COD' AND o.payment_status = 'COD'
                 THEN (oi.price_at_purchase * oi.quantity + oi.delivery_fee)
                 ELSE 0 END AS collect_amount,
            p.name_en AS product_name, p.main_image,
            u_buyer.name AS buyer_name, u_buyer.phone AS buyer_phone,
            a.city, a.subcity_region, a.specific_address, a.landmark
     FROM deliveries d
     JOIN order_items oi ON oi.id = d.order_item_id
     JOIN products p ON oi.product_id = p.id
     JOIN users u_seller ON p.seller_id = u_seller.id
     LEFT JOIN shops s ON s.owner_user_id = p.seller_id
     JOIN orders o ON oi.order_id = o.id
     JOIN users u_buyer ON o.user_id = u_buyer.id
     JOIN addresses a ON o.address_id = a.id
     WHERE d.agent_id = ?
     ORDER BY CASE d.status WHEN 'on_the_way' THEN 1 WHEN 'picked_up' THEN 2 WHEN 'assigned' THEN 3 WHEN 'pending_approval' THEN 4 ELSE 5 END, d.id DESC`,
    targetId
  );
  res.json(rows);
});

app.patch('/api/deliveries/:itemId/status', authenticateToken, requireRole('agent', 'admin'), async (req: AuthedRequest, res) => {
  const itemId = Number(req.params.itemId);
  const { status } = req.body as { status?: string };
  if (status !== 'picked_up' && status !== 'on_the_way') {
    res.status(400).json({ error: 'Allowed transitions: picked_up, on_the_way.' });
    return;
  }

  const delivery = (await db.get(
    `SELECT d.id, d.status, d.agent_id, oi.order_id, oi.pickup_source,
            o.user_id AS buyer_id, p.name_en AS product_name, COALESCE(s.shop_name, u_seller.name) AS seller_name
     FROM deliveries d
     JOIN order_items oi ON oi.id = d.order_item_id
     JOIN orders o ON oi.order_id = o.id
     JOIN products p ON oi.product_id = p.id
     JOIN users u_seller ON p.seller_id = u_seller.id
     LEFT JOIN shops s ON s.owner_user_id = p.seller_id
     WHERE d.order_item_id = ?`,
    itemId
  )) as
    | {
        id: number;
        status: string;
        agent_id: number | null;
        order_id: number;
        pickup_source: string;
        buyer_id: number;
        product_name: string;
        seller_name: string;
      }
    | undefined;

  if (!delivery) {
    res.status(404).json({ error: 'Delivery record not found.' });
    return;
  }
  if (delivery.agent_id !== req.user!.id && req.user!.role !== 'admin') {
    res.status(403).json({ error: 'This delivery is not assigned to you.' });
    return;
  }

  const transitions: Record<string, string> = { assigned: 'picked_up', picked_up: 'on_the_way' };
  if (transitions[delivery.status] !== status) {
    res.status(400).json({ error: `Cannot transition from ${delivery.status} to ${status}.` });
    return;
  }

  const tsCol = status === 'picked_up' ? 'picked_up_at' : 'on_the_way_at';
  await db.run(`UPDATE deliveries SET status = ?, ${tsCol} = CURRENT_TIMESTAMP WHERE id = ?`, status, delivery.id);
  await db.run(`UPDATE order_items SET item_status = ? WHERE id = ?`, status, itemId);

  await logDeliveryEvent(
    itemId,
    delivery.order_id,
    'agent',
    req.user!.name,
    status,
    status === 'picked_up'
      ? `Agent ${req.user!.name} picked up ${delivery.product_name} from ${
          delivery.pickup_source === 'seller' ? `seller (${delivery.seller_name})` : 'iSaw market Hub'
        }`
      : `Agent ${req.user!.name} is en route to buyer`
  );

  if (status === 'on_the_way') {
    await createNotification(
      delivery.buyer_id,
      `Your Order #${delivery.order_id} Is En Route`,
      `${req.user!.name} is on the way with ${delivery.product_name}. Open Track Delivery to accept and generate your handoff code.`,
      'delivery',
      'track'
    );
    void sendOrderMilestoneSms({
      orderId: delivery.order_id,
      eventType: 'en_route',
      agentName: req.user!.name,
      productName: delivery.product_name,
    }).catch(() => {});
    void sendOrderMilestoneTelegram({
      orderId: delivery.order_id,
      eventType: 'en_route',
      agentName: req.user!.name,
      productName: delivery.product_name,
    }).catch(() => {});
  }

  broadcastRealtime('delivery:sync', { kind: 'agent_status_step', orderId: delivery.order_id, orderItemId: itemId, status });
  res.json({ success: true, new_status: status });
});

app.post('/api/deliveries/:itemId/submit-code', authenticateToken, requireRole('agent', 'admin'), async (req: AuthedRequest, res) => {
  const itemId = Number(req.params.itemId);
  const code = String((req.body as { code?: string }).code || '').trim().toUpperCase();
  if (code.length < 4) {
    res.status(400).json({ error: 'Enter the buyer’s 6-character verification code.' });
    return;
  }

  const delivery = (await db.get(
    `SELECT d.id, d.status, d.agent_id, d.failed_code_attempts,
            oi.order_id, oi.buyer_accepted, oi.secret_code, p.name_en AS product_name
     FROM deliveries d
     JOIN order_items oi ON oi.id = d.order_item_id
     JOIN products p ON oi.product_id = p.id
     WHERE d.order_item_id = ?`,
    itemId
  )) as
    | {
        id: number;
        status: string;
        agent_id: number | null;
        failed_code_attempts: number;
        order_id: number;
        buyer_accepted: number;
        secret_code: string | null;
        product_name: string;
      }
    | undefined;

  if (!delivery) {
    res.status(404).json({ error: 'Delivery not found.' });
    return;
  }
  if (delivery.agent_id !== req.user!.id && req.user!.role !== 'admin') {
    res.status(403).json({ error: 'This delivery is not assigned to you.' });
    return;
  }
  if (delivery.status !== 'on_the_way') {
    res.status(400).json({ error: 'Delivery must be En Route before submitting code.' });
    return;
  }
  if (!delivery.buyer_accepted || !delivery.secret_code) {
    res.status(400).json({ error: 'Buyer has not accepted the delivery yet.' });
    return;
  }

  if (code !== delivery.secret_code.toUpperCase()) {
    const attempts = (delivery.failed_code_attempts || 0) + 1;
    await db.run(`UPDATE deliveries SET failed_code_attempts = ? WHERE id = ?`, attempts, delivery.id);
    await logDeliveryEvent(
      itemId,
      delivery.order_id,
      'agent',
      req.user!.name,
      'wrong_code_attempt',
      `Agent entered incorrect verification code (Attempt #${attempts})`
    );
    if (attempts >= 3) {
      await notifyAdmins(
        `Repeated Wrong Code (#${delivery.order_id})`,
        `Agent ${req.user!.name} had ${attempts} failed code attempts for ${delivery.product_name}.`,
        'alert',
        'admin'
      );
    }
    res.status(400).json({
      success: false,
      attempts,
      error:
        attempts >= 3
          ? `Incorrect code (${attempts} failed attempts). Confirm code with buyer or report a problem.`
          : `Incorrect code — ask the buyer to read it again (Attempt ${attempts}).`,
    });
    return;
  }

  await db.run(
    `UPDATE deliveries SET status = 'pending_approval', agent_submitted_code = ? WHERE id = ?`,
    code,
    delivery.id
  );
  await db.run(`UPDATE order_items SET item_status = 'pending_approval' WHERE id = ?`, itemId);

  await logDeliveryEvent(
    itemId,
    delivery.order_id,
    'agent',
    req.user!.name,
    'code_submitted',
    `Agent submitted matching buyer code ${code} for admin sign-off`
  );
  await notifyAdmins(
    `Code Pending Approval (#${delivery.order_id})`,
    `${req.user!.name} submitted matching code ${code} for ${delivery.product_name}.`,
    'approval',
    'admin'
  );

  broadcastRealtime('delivery:sync', { kind: 'code_submitted', orderId: delivery.order_id, orderItemId: itemId });
  res.json({ success: true });
});

app.post('/api/deliveries/:itemId/report', authenticateToken, requireRole('agent', 'admin'), async (req: AuthedRequest, res) => {
  const itemId = Number(req.params.itemId);
  const { reason, note } = req.body as { reason?: string; note?: string };
  if (!reason?.trim()) {
    res.status(400).json({ error: 'Problem reason is required.' });
    return;
  }
  const delivery = (await db.get(
    `SELECT d.id, d.agent_id, oi.order_id, p.name_en AS product_name
     FROM deliveries d
     JOIN order_items oi ON oi.id = d.order_item_id
     JOIN products p ON oi.product_id = p.id
     WHERE d.order_item_id = ?`,
    itemId
  )) as { id: number; agent_id: number | null; order_id: number; product_name: string } | undefined;

  if (!delivery) {
    res.status(404).json({ error: 'Delivery not found.' });
    return;
  }
  if (delivery.agent_id !== req.user!.id && req.user!.role !== 'admin') {
    res.status(403).json({ error: 'This delivery is not assigned to you.' });
    return;
  }

  await db.run(
    `INSERT INTO delivery_reports (order_item_id, delivery_id, agent_id, reason, note)
     VALUES (?, ?, ?, ?, ?)`,
    itemId,
    delivery.id,
    req.user!.id,
    reason.trim(),
    note?.trim() || null
  );

  await logDeliveryEvent(
    itemId,
    delivery.order_id,
    'agent',
    req.user!.name,
    'problem_reported',
    `Reported "${reason.trim()}"${note?.trim() ? `: ${note.trim()}` : ''}`
  );
  await notifyAdmins(
    `Delivery Problem Reported (#${delivery.order_id})`,
    `${req.user!.name} flagged ${delivery.product_name}: ${reason.replace(/_/g, ' ')}.`,
    'alert',
    'admin'
  );

  broadcastRealtime('delivery:sync', { kind: 'problem_reported', orderId: delivery.order_id, orderItemId: itemId });
  res.json({ success: true });
});

// ============================================================================
// ADMIN DELIVERY CONTROL TOWER
// ============================================================================

app.get('/api/admin/deliveries', authenticateToken, requireRole('admin'), async (_req, res) => {
  const rows = await db.all(
    `SELECT d.id AS delivery_id, d.order_item_id, oi.order_id, d.agent_id,
            u_agent.name AS agent_name, u_agent.phone AS agent_phone,
            d.delivery_fee, d.status AS delivery_status, oi.item_status, oi.delivery_region,
            oi.secret_code, d.agent_submitted_code, d.failed_code_attempts,
            oi.pickup_source, COALESCE(s.shop_name, u_seller.name) AS seller_name,
            COALESCE(oi.seller_pickup_address, s.pickup_address, u_seller.pickup_address) AS seller_pickup_address,
            p.name_en AS product_name, u_buyer.name AS buyer_name, u_buyer.phone AS buyer_phone,
            a.city, a.subcity_region, a.specific_address, d.created_at, d.approved_at
     FROM deliveries d
     JOIN order_items oi ON oi.id = d.order_item_id
     JOIN products p ON oi.product_id = p.id
     JOIN users u_seller ON p.seller_id = u_seller.id
     LEFT JOIN shops s ON s.owner_user_id = p.seller_id
     JOIN orders o ON oi.order_id = o.id
     JOIN users u_buyer ON o.user_id = u_buyer.id
     JOIN addresses a ON o.address_id = a.id
     LEFT JOIN users u_agent ON d.agent_id = u_agent.id
     ORDER BY d.id DESC`
  );
  res.json(rows);
});

app.get('/api/admin/deliveries/:itemId/events', authenticateToken, requireRole('admin'), async (req, res) => {
  const itemId = Number(req.params.itemId);
  const events = await db.all(`SELECT * FROM delivery_events WHERE order_item_id = ? ORDER BY id ASC`, itemId);
  res.json(events);
});

app.get('/api/admin/deliveries/pending', authenticateToken, requireRole('admin'), async (_req, res) => {
  const rows = await db.all(
    `SELECT d.id AS delivery_id, d.order_item_id, oi.order_id, d.agent_id,
            u_agent.name AS agent_name, u_agent.phone AS agent_phone,
            d.delivery_fee, d.status AS delivery_status, oi.item_status, oi.delivery_region,
            oi.secret_code, d.agent_submitted_code, d.failed_code_attempts,
            oi.pickup_source, COALESCE(s.shop_name, u_seller.name) AS seller_name,
            COALESCE(oi.seller_pickup_address, s.pickup_address, u_seller.pickup_address) AS seller_pickup_address,
            p.name_en AS product_name, u_buyer.name AS buyer_name, u_buyer.phone AS buyer_phone,
            a.city, a.subcity_region, a.specific_address, d.created_at, d.approved_at
     FROM deliveries d
     JOIN order_items oi ON oi.id = d.order_item_id
     JOIN products p ON oi.product_id = p.id
     JOIN users u_seller ON p.seller_id = u_seller.id
     LEFT JOIN shops s ON s.owner_user_id = p.seller_id
     JOIN orders o ON oi.order_id = o.id
     JOIN users u_buyer ON o.user_id = u_buyer.id
     JOIN addresses a ON o.address_id = a.id
     LEFT JOIN users u_agent ON d.agent_id = u_agent.id
     WHERE d.status = 'pending_approval'
     ORDER BY d.id DESC`
  );
  res.json(rows);
});

app.get('/api/admin/deliveries/unassigned', authenticateToken, requireRole('admin'), async (_req, res) => {
  const rows = await db.all(
    `SELECT oi.id AS order_item_id, oi.order_id, oi.quantity, oi.price_at_purchase,
            oi.delivery_fee, oi.delivery_region, oi.item_status,
            oi.pickup_source, COALESCE(s.shop_name, u_seller.name) AS seller_name,
            COALESCE(oi.seller_pickup_address, s.pickup_address, u_seller.pickup_address) AS seller_pickup_address,
            p.name_en AS product_name, u_buyer.name AS buyer_name, u_buyer.phone AS buyer_phone,
            a.city, a.subcity_region, a.specific_address, o.created_at, o.payment_status
     FROM order_items oi
     JOIN products p ON oi.product_id = p.id
     JOIN users u_seller ON p.seller_id = u_seller.id
     LEFT JOIN shops s ON s.owner_user_id = p.seller_id
     JOIN orders o ON oi.order_id = o.id
     JOIN users u_buyer ON o.user_id = u_buyer.id
     JOIN addresses a ON o.address_id = a.id
     LEFT JOIN deliveries d ON d.order_item_id = oi.id
     WHERE oi.delivery_handler = 'platform'
       AND o.status IN ('Approved', 'partially_complete')
       AND oi.item_status != 'cancelled'
       AND (oi.item_status = 'unassigned' OR d.status = 'unassigned' OR d.id IS NULL)
     ORDER BY o.id DESC`
  );
  res.json(rows);
});

app.post('/api/admin/deliveries/assign', authenticateToken, requireRole('admin'), async (req: AuthedRequest, res) => {
  const { order_item_id, agent_id } = req.body as { order_item_id?: number; agent_id?: number };
  if (!order_item_id || !agent_id) {
    res.status(400).json({ error: 'order_item_id and agent_id are required.' });
    return;
  }

  const agent = (await db.get(
    `SELECT id, name, phone, region, status FROM users WHERE id = ? AND role = 'agent'`,
    Number(agent_id)
  )) as { id: number; name: string; phone: string; region: string | null; status: string } | undefined;
  if (!agent) {
    res.status(404).json({ error: 'Agent not found.' });
    return;
  }
  if (agent.status !== 'active') {
    res.status(400).json({ error: `Agent account is ${agent.status}.` });
    return;
  }

  const item = (await db.get(
    `SELECT oi.id, oi.order_id, oi.delivery_fee, oi.pickup_source,
            COALESCE(oi.seller_pickup_address, s.pickup_address, u_seller.pickup_address) AS seller_pickup_address,
            COALESCE(s.shop_name, u_seller.name) AS seller_name,
            p.name_en AS product_name,
            a.city, a.subcity_region, o.user_id AS buyer_id, o.status AS order_status
     FROM order_items oi
     JOIN products p ON oi.product_id = p.id
     JOIN users u_seller ON p.seller_id = u_seller.id
     LEFT JOIN shops s ON s.owner_user_id = p.seller_id
     JOIN orders o ON oi.order_id = o.id
     JOIN addresses a ON o.address_id = a.id
     WHERE oi.id = ?`,
    Number(order_item_id)
  )) as
    | {
        id: number;
        order_id: number;
        delivery_fee: number;
        pickup_source: string;
        seller_pickup_address: string | null;
        seller_name: string;
        product_name: string;
        city: string;
        subcity_region: string | null;
        buyer_id: number;
        order_status: string;
      }
    | undefined;
  if (!item) {
    res.status(404).json({ error: 'Order item not found.' });
    return;
  }
  if (item.order_status !== 'Approved' && item.order_status !== 'partially_complete') {
    res.status(400).json({ error: `Cannot assign agent while order status is "${item.order_status}". Verify payment first.` });
    return;
  }

  const existing = (await db.get(`SELECT id FROM deliveries WHERE order_item_id = ?`, item.id)) as
    | { id: number }
    | undefined;
  if (existing) {
    await db.run(
      `UPDATE deliveries SET agent_id = ?, status = 'assigned', assigned_at = CURRENT_TIMESTAMP, agent_submitted_code = NULL WHERE id = ?`,
      agent.id,
      existing.id
    );
  } else {
    await db.run(
      `INSERT INTO deliveries (order_item_id, agent_id, delivery_fee, status, assigned_at) VALUES (?, ?, ?, 'assigned', CURRENT_TIMESTAMP)`,
      item.id,
      agent.id,
      item.delivery_fee || 0
    );
  }
  await db.run(
    `UPDATE order_items SET item_status = 'assigned', delivery_handler = 'platform' WHERE id = ?`,
    item.id
  );

  await logDeliveryEvent(
    item.id,
    item.order_id,
    'admin',
    req.user!.name,
    'assigned',
    `Manually assigned to ${agent.name} (${agent.region || 'Fleet'})`
  );
  const pickupHint =
    item.pickup_source === 'seller'
      ? `Pickup from ${item.seller_name} (${item.seller_pickup_address || 'Seller Storefront'}) -> `
      : '';
  await createNotification(
    agent.id,
    `New Delivery Assigned (#${item.order_id})`,
    `${pickupHint}${item.product_name} · ${item.city}${item.subcity_region ? ', ' + item.subcity_region : ''} (Fee: ${item.delivery_fee} ETB).`,
    'delivery',
    'agent'
  );
  await createNotification(
    item.buyer_id,
    `Agent Assigned (#${item.order_id})`,
    `${agent.name} (${agent.phone}) will deliver your ${item.product_name}.`,
    'delivery',
    'track'
  );

  broadcastRealtime('delivery:sync', { kind: 'assigned', orderId: item.order_id, orderItemId: item.id, agentId: agent.id });
  res.json({ success: true, message: `Assigned to ${agent.name}.` });
});

app.patch('/api/admin/deliveries/:itemId/reassign', authenticateToken, requireRole('admin'), async (req: AuthedRequest, res) => {
  const itemId = Number(req.params.itemId);
  const { agent_id } = req.body as { agent_id?: number };
  if (!agent_id) {
    res.status(400).json({ error: 'agent_id is required.' });
    return;
  }

  const newAgent = (await db.get(
    `SELECT id, name, phone, status FROM users WHERE id = ? AND role = 'agent'`,
    Number(agent_id)
  )) as { id: number; name: string; phone: string; status: string } | undefined;
  if (!newAgent || newAgent.status !== 'active') {
    res.status(400).json({ error: 'Valid active agent required.' });
    return;
  }

  const delivery = (await db.get(
    `SELECT d.id, d.status, d.agent_id, oi.order_id, p.name_en AS product_name
     FROM deliveries d
     JOIN order_items oi ON oi.id = d.order_item_id
     JOIN products p ON oi.product_id = p.id
     WHERE d.order_item_id = ?`,
    itemId
  )) as { id: number; status: string; agent_id: number | null; order_id: number; product_name: string } | undefined;

  if (!delivery) {
    res.status(404).json({ error: 'Delivery not found.' });
    return;
  }
  if (['delivered', 'cancelled'].includes(delivery.status)) {
    res.status(400).json({ error: `Cannot reassign a ${delivery.status} delivery.` });
    return;
  }

  const oldAgentId = delivery.agent_id;
  await db.run(
    `UPDATE deliveries SET agent_id = ?, status = 'assigned', agent_submitted_code = NULL, assigned_at = CURRENT_TIMESTAMP WHERE id = ?`,
    newAgent.id,
    delivery.id
  );
  await db.run(`UPDATE order_items SET item_status = 'assigned' WHERE id = ?`, itemId);

  await logDeliveryEvent(
    itemId,
    delivery.order_id,
    'admin',
    req.user!.name,
    'reassigned',
    `Reassigned delivery to ${newAgent.name}`
  );
  await createNotification(
    newAgent.id,
    `Delivery Reassigned to You (#${delivery.order_id})`,
    `${delivery.product_name} is now assigned to you.`,
    'delivery',
    'agent'
  );
  if (oldAgentId && oldAgentId !== newAgent.id) {
    await createNotification(
      oldAgentId,
      `Delivery Reassigned (#${delivery.order_id})`,
      `${delivery.product_name} was reassigned to another courier. No action needed.`,
      'delivery',
      'agent'
    );
  }

  broadcastRealtime('delivery:sync', { kind: 'reassigned', orderId: delivery.order_id, orderItemId: itemId, agentId: newAgent.id });
  res.json({ success: true, message: `Reassigned to ${newAgent.name}.` });
});

app.post('/api/admin/deliveries/auto-dispatch', authenticateToken, requireRole('admin'), async (req: AuthedRequest, res) => {
  const unassigned = (await db.all(
    `SELECT oi.id AS order_item_id, oi.order_id, oi.delivery_fee, oi.delivery_region,
            oi.pickup_source, COALESCE(s.shop_name, u_seller.name) AS seller_name,
            COALESCE(oi.seller_pickup_address, s.pickup_address, u_seller.pickup_address) AS seller_pickup_address,
            p.name_en AS product_name, a.city, a.subcity_region
     FROM order_items oi
     JOIN products p ON oi.product_id = p.id
     JOIN users u_seller ON p.seller_id = u_seller.id
     LEFT JOIN shops s ON s.owner_user_id = p.seller_id
     JOIN orders o ON oi.order_id = o.id
     JOIN addresses a ON o.address_id = a.id
     LEFT JOIN deliveries d ON d.order_item_id = oi.id
     WHERE oi.delivery_handler = 'platform'
       AND o.status IN ('Approved', 'partially_complete')
       AND oi.item_status != 'cancelled'
       AND (oi.item_status = 'unassigned' OR d.status = 'unassigned' OR d.id IS NULL)`
  )) as Array<{
    order_item_id: number;
    order_id: number;
    delivery_fee: number;
    delivery_region: 'INSIDE_ADDIS' | 'OUTSIDE_ADDIS';
    pickup_source: string;
    seller_name: string;
    seller_pickup_address: string | null;
    product_name: string;
    city: string;
    subcity_region: string | null;
  }>;

  let assignedCount = 0;
  for (const item of unassigned) {
    const exactLoc = isAddisAddress(item.city) ? item.subcity_region : item.city;
    const agent = await autoAssignAgent(item.delivery_region, exactLoc);
    if (!agent) continue;

    const existing = (await db.get(
      `SELECT id FROM deliveries WHERE order_item_id = ?`,
      item.order_item_id
    )) as { id: number } | undefined;
    if (existing) {
      await db.run(
        `UPDATE deliveries SET agent_id = ?, status = 'assigned', assigned_at = CURRENT_TIMESTAMP WHERE id = ?`,
        agent.id,
        existing.id
      );
    } else {
      await db.run(
        `INSERT INTO deliveries (order_item_id, agent_id, delivery_fee, status, assigned_at) VALUES (?, ?, ?, 'assigned', CURRENT_TIMESTAMP)`,
        item.order_item_id,
        agent.id,
        item.delivery_fee || 0
      );
    }
    await db.run(`UPDATE order_items SET item_status = 'assigned' WHERE id = ?`, item.order_item_id);
    await logDeliveryEvent(
      item.order_item_id,
      item.order_id,
      'admin',
      req.user!.name,
      'auto_dispatched',
      `Batch auto-dispatched to ${agent.name}`
    );
    const pickupHint =
      item.pickup_source === 'seller'
        ? `Pickup from ${item.seller_name} (${item.seller_pickup_address || 'Seller Storefront'}) -> `
        : '';
    await createNotification(
      agent.id,
      `New Delivery Assigned (#${item.order_id})`,
      `${pickupHint}${item.product_name} · ${item.city}`,
      'delivery',
      'agent'
    );
    assignedCount++;
  }

  if (assignedCount > 0) {
    broadcastRealtime('delivery:sync', { kind: 'auto_dispatched', assignedCount });
  }
  res.json({ success: true, assigned_count: assignedCount, remaining: unassigned.length - assignedCount });
});

app.post('/api/admin/deliveries/:itemId/approve', authenticateToken, requireRole('admin'), async (req: AuthedRequest, res) => {
  const itemId = Number(req.params.itemId);
  const delivery = (await db.get(
    `SELECT d.id, d.status, d.agent_id, d.agent_submitted_code, oi.secret_code, oi.order_id,
            o.user_id AS buyer_id, p.name_en AS product_name, p.seller_id
     FROM deliveries d
     JOIN order_items oi ON oi.id = d.order_item_id
     JOIN orders o ON oi.order_id = o.id
     JOIN products p ON oi.product_id = p.id
     WHERE d.order_item_id = ?`,
    itemId
  )) as
    | {
        id: number;
        status: string;
        agent_id: number | null;
        agent_submitted_code: string | null;
        secret_code: string | null;
        order_id: number;
        buyer_id: number;
        product_name: string;
        seller_id: number;
      }
    | undefined;

  if (!delivery) {
    res.status(404).json({ error: 'Delivery not found.' });
    return;
  }
  if (delivery.status !== 'pending_approval') {
    res.status(400).json({ error: `Status is '${delivery.status}', not pending_approval.` });
    return;
  }
  if (
    !delivery.agent_submitted_code ||
    !delivery.secret_code ||
    delivery.agent_submitted_code.toUpperCase() !== delivery.secret_code.toUpperCase()
  ) {
    res.status(400).json({ error: 'Code mismatch. Cannot approve delivery.' });
    return;
  }

  try {
    await db.transaction(async (tx) => {
      await tx.run(`UPDATE deliveries SET status = 'delivered', approved_at = CURRENT_TIMESTAMP WHERE id = ?`, delivery.id);
      await tx.run(`UPDATE order_items SET item_status = 'delivered', delivered_at = CURRENT_TIMESTAMP WHERE id = ?`, itemId);
      await checkOrderCompletion(delivery.order_id, tx);

      await logDeliveryEvent(
        itemId,
        delivery.order_id,
        'admin',
        req.user!.name,
        'approved_delivered',
        `Admin verified matching code ${delivery.secret_code} and completed delivery`,
        tx
      );

      const unlocked = await tx.run(
        `UPDATE seller_payouts
         SET escrow_status = 'ready_for_payout', updated_at = CURRENT_TIMESTAMP
         WHERE order_item_id = ? AND escrow_status = 'held'`,
        itemId
      );

      if (unlocked.changes > 0) {
        await logDeliveryEvent(
          itemId,
          delivery.order_id,
          'system',
          'iSaw market Escrow',
          'escrow_unlocked',
          `Delivery verified — seller payout moved from Held in Trade Assurance Escrow to Ready for Payout`,
          tx
        );
        await createNotification(
          delivery.seller_id,
          `Escrow Unlocked — Ready for Payout (#${delivery.order_id})`,
          `${delivery.product_name} was delivered & verified. Your payout is ready for disbursement.`,
          'payment',
          'seller',
          tx
        );
        await notifyAdmins(
          `Seller Payout Ready (#${delivery.order_id})`,
          `${delivery.product_name} delivered & verified. Ready to release from Admin Escrow.`,
          'payment',
          'admin',
          tx
        );
      }

      await createNotification(
        delivery.buyer_id,
        `Delivered & Verified (#${delivery.order_id})`,
        `Your ${delivery.product_name} delivery has been verified and completed.`,
        'delivery',
        'track',
        tx
      );
      if (delivery.agent_id) {
        await createNotification(
          delivery.agent_id,
          `Delivery Approved (#${delivery.order_id})`,
          `Admin verified code for ${delivery.product_name}. Delivery fee credited.`,
          'delivery',
          'agent',
          tx
        );
      }
    });

    broadcastRealtime('delivery:sync', { kind: 'approved_delivered', orderId: delivery.order_id, orderItemId: itemId });
    void sendOrderMilestoneSms({
      orderId: delivery.order_id,
      eventType: 'delivered',
      productName: delivery.product_name,
    }).catch(() => {});
    void sendOrderMilestoneTelegram({
      orderId: delivery.order_id,
      eventType: 'delivered',
      productName: delivery.product_name,
    }).catch(() => {});
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

app.post('/api/admin/deliveries/:itemId/reject', authenticateToken, requireRole('admin'), async (req: AuthedRequest, res) => {
  const itemId = Number(req.params.itemId);
  const { reason } = req.body as { reason?: string };
  const delivery = (await db.get(
    `SELECT d.id, d.agent_id, oi.order_id, p.name_en AS product_name
     FROM deliveries d
     JOIN order_items oi ON oi.id = d.order_item_id
     JOIN products p ON oi.product_id = p.id
     WHERE d.order_item_id = ?`,
    itemId
  )) as { id: number; agent_id: number | null; order_id: number; product_name: string } | undefined;

  if (!delivery) {
    res.status(404).json({ error: 'Delivery not found.' });
    return;
  }

  await db.run(
    `UPDATE deliveries SET status = 'on_the_way', agent_submitted_code = NULL, reject_reason = 'admin_rejected', reject_note = ? WHERE id = ?`,
    reason?.trim() || 'Code verification rejected by admin',
    delivery.id
  );
  await db.run(`UPDATE order_items SET item_status = 'on_the_way' WHERE id = ?`, itemId);

  await logDeliveryEvent(
    itemId,
    delivery.order_id,
    'admin',
    req.user!.name,
    'code_rejected',
    `Admin rejected submitted code (${reason?.trim() || 'Mismatch'}) — reset to En Route`
  );
  if (delivery.agent_id) {
    await createNotification(
      delivery.agent_id,
      `Code Rejected (#${delivery.order_id})`,
      `Admin reset ${delivery.product_name} to En Route. Please re-verify the buyer’s code.`,
      'alert',
      'agent'
    );
  }

  broadcastRealtime('delivery:sync', { kind: 'code_rejected', orderId: delivery.order_id, orderItemId: itemId });
  res.json({ success: true });
});

// ============================================================================
// ADMIN PAYMENT VERIFICATION (GATEKEEPER BEFORE DISPATCH)
// ============================================================================

app.get('/api/admin/orders/pending-payments', authenticateToken, requireRole('admin'), async (_req, res) => {
  const orders = (await db.all(
    `SELECT o.*, u.name AS buyer_name, u.phone AS buyer_phone,
            a.city, a.subcity_region, a.specific_address
     FROM orders o
     JOIN users u ON o.user_id = u.id
     JOIN addresses a ON o.address_id = a.id
     WHERE o.payment_status IN ('Pending Verification', 'Unpaid')
       AND o.status != 'Cancelled'
     ORDER BY o.id DESC`
  )) as Array<Record<string, unknown>>;

  const enriched = await Promise.all(
    orders.map(async (o) => {
      const orderId = Number(o.id);
      const ref = typeof o.payment_reference === 'string' ? o.payment_reference.trim() : '';
      const proofHash = typeof o.proof_sha256 === 'string' ? o.proof_sha256.trim() : '';
      const dupRefIds = ref
        ? (
            (await db.all(
              `SELECT id FROM orders
               WHERE UPPER(TRIM(payment_reference)) = UPPER(TRIM(?))
                 AND payment_method = ?
                 AND id != ?
                 AND status != 'Cancelled'
               ORDER BY id DESC LIMIT 5`,
              ref,
              String(o.payment_method),
              orderId
            )) as Array<{ id: number }>
          ).map((r) => r.id)
        : [];
      const dupProofIds = proofHash
        ? (
            (await db.all(
              `SELECT id FROM orders
               WHERE proof_sha256 = ?
                 AND id != ?
                 AND status != 'Cancelled'
               ORDER BY id DESC LIMIT 5`,
              proofHash,
              orderId
            )) as Array<{ id: number }>
          ).map((r) => r.id)
        : [];

      const items = await db.all(
        `SELECT oi.*, p.name_en AS product_name, p.main_image
         FROM order_items oi JOIN products p ON oi.product_id = p.id
         WHERE oi.order_id = ?`,
        orderId
      );

      return {
        ...o,
        proof_image: o.proof_image ? `/api/orders/${orderId}/proof` : null,
        has_proof: Boolean(o.proof_image),
        proof_sha256_short: proofHash ? proofHash.slice(0, 12) : null,
        buyer_phone_masked: maskPhone(typeof o.buyer_phone === 'string' ? o.buyer_phone : ''),
        duplicate_reference_orders: dupRefIds,
        duplicate_proof_orders: dupProofIds,
        privacy_protected: true,
        items,
      };
    })
  );
  res.json(enriched);
});

async function executeOrderPaymentVerification(
  orderId: number,
  action: 'approve' | 'reject',
  adminUser: { id: number; name: string },
  rejectionReason?: string,
  options?: {
    verifiedAmount?: number;
    verifiedReference?: string;
    verificationNote?: string;
    rejectionProofStoragePath?: string | null;
    ipAddress?: string | null;
    requireRejectReason?: boolean;
  }
): Promise<{ ok: boolean; status: number; message: string }> {
  const order = (await db.get(
    `SELECT o.*, a.city, a.subcity_region
     FROM orders o JOIN addresses a ON o.address_id = a.id
     WHERE o.id = ?`,
    orderId
  )) as
    | {
        id: number;
        user_id: number;
        total_amount: number;
        payment_method: string;
        payment_status: string;
        status: string;
        payment_reference: string | null;
        city: string;
        subcity_region: string | null;
      }
    | undefined;

  if (!order) {
    return { ok: false, status: 404, message: 'Order not found.' };
  }
  if (order.status === 'Cancelled') {
    return { ok: false, status: 400, message: 'Order was already cancelled.' };
  }
  if (order.payment_status !== 'Pending Verification' && order.payment_status !== 'Unpaid') {
    return {
      ok: false,
      status: 409,
      message: `Order payment already processed (${order.payment_status}).`,
    };
  }

  if (action === 'reject' && options?.requireRejectReason) {
    const cleanReason = (rejectionReason || '').trim();
    if (cleanReason.length < 5) {
      return {
        ok: false,
        status: 400,
        message: 'A rejection reason (at least 5 characters) is required for audit compliance.',
      };
    }
  }

  if (action === 'approve') {
    if (options?.verifiedAmount !== undefined && Number.isFinite(Number(options.verifiedAmount))) {
      const diff = Math.abs(Number(options.verifiedAmount) - Number(order.total_amount));
      if (diff > 0.01) {
        return {
          ok: false,
          status: 400,
          message: `Confirmed amount (${Number(options.verifiedAmount).toLocaleString()} ETB) does not match order total (${Number(order.total_amount).toLocaleString()} ETB).`,
        };
      }
    }
    if (options?.verifiedReference !== undefined && options.verifiedReference.trim()) {
      const expectedRef = (order.payment_reference || '').trim().toUpperCase();
      const confirmedRef = options.verifiedReference.trim().toUpperCase();
      if (expectedRef && confirmedRef !== expectedRef) {
        return {
          ok: false,
          status: 400,
          message: `Confirmed reference (${confirmedRef}) does not match buyer's submitted reference (${expectedRef}).`,
        };
      }
    }
  }

  const items = (await db.all(
    `SELECT oi.*, p.name_en AS product_name, p.seller_id, u.role AS seller_role,
            s.id AS shop_id,
            s.payout_method, s.payout_account_number, s.payout_account_name,
            COALESCE(s.shop_name, u.name) AS seller_name
     FROM order_items oi
     JOIN products p ON oi.product_id = p.id
     JOIN users u ON p.seller_id = u.id
     LEFT JOIN shops s ON s.owner_user_id = p.seller_id
     WHERE oi.order_id = ?`,
    orderId
  )) as Array<{
    id: number;
    product_id: number;
    quantity: number;
    price_at_purchase: number;
    delivery_fee: number;
    delivery_region: 'INSIDE_ADDIS' | 'OUTSIDE_ADDIS';
    product_name: string;
    seller_id: number;
    seller_role: string;
    shop_id: number | null;
    payout_method: string | null;
    payout_account_number: string | null;
    payout_account_name: string | null;
    seller_name: string;
  }>;

  if (action === 'reject') {
    const cleanRejectReason = (rejectionReason || '').trim().slice(0, 200);
    const rejProofValue = options?.rejectionProofStoragePath || null;
    try {
      const resReject = await db.transaction(async (tx) => {
        const lockRes = await tx.run(
          `UPDATE orders
           SET payment_status = 'Rejected',
               status = 'Cancelled',
               verified_by_admin_id = ?,
               verified_at = CURRENT_TIMESTAMP,
               verification_note = ?,
               rejection_proof_image = COALESCE(?, rejection_proof_image),
               updated_at = CURRENT_TIMESTAMP
           WHERE id = ?
             AND payment_status IN ('Pending Verification', 'Unpaid')
             AND status != 'Cancelled'`,
          adminUser.id,
          cleanRejectReason || 'Rejected by admin',
          rejProofValue,
          orderId
        );
        if (lockRes.changes !== 1) {
          return { ok: false, status: 409, message: 'Order payment was already processed concurrently.' };
        }

        for (const item of items) {
          await tx.run(`UPDATE order_items SET item_status = 'cancelled' WHERE id = ?`, item.id);
          await tx.run(`UPDATE products SET stock_qty = stock_qty + ? WHERE id = ?`, item.quantity, item.product_id);
          await logDeliveryEvent(
            item.id,
            orderId,
            'admin',
            adminUser.name,
            'payment_rejected',
            cleanRejectReason
              ? `Payment proof rejected (${cleanRejectReason}) — order cancelled and stock restored`
              : `Payment proof rejected by admin — order cancelled and stock restored`,
            tx
          );
        }

        await logPaymentAudit(
          {
            orderId,
            actorUserId: adminUser.id,
            actorName: adminUser.name,
            actorRole: 'admin',
            action: 'rejected',
            paymentMethod: order.payment_method,
            paymentReference: order.payment_reference,
            amountEtb: Number(order.total_amount || 0),
            note: rejProofValue
              ? `${cleanRejectReason || 'Payment proof rejected'} (annotated screenshot attached)`
              : cleanRejectReason || 'Payment proof rejected',
            ipAddress: options?.ipAddress || null,
          },
          tx
        );

        await createNotification(
          order.user_id,
          `Payment Rejected (#${orderId})`,
          cleanRejectReason
            ? `Your ${order.payment_method} payment could not be verified: ${cleanRejectReason}.`
            : `Your ${order.payment_method} payment could not be verified. Please contact support or reorder.`,
          'alert',
          'track',
          tx
        );
        return { ok: true, status: 200, message: `Order #${orderId} payment rejected and stock restored.` };
      });
      if (resReject.ok) {
        broadcastRealtime('delivery:sync', { kind: 'payment_rejected', orderId });
        void sendOrderMilestoneSms({ orderId, eventType: 'payment_rejected' }).catch(() => {});
        void sendOrderMilestoneTelegram({ orderId, eventType: 'payment_rejected' }).catch(() => {});
      }
      return resReject;
    } catch (err) {
      return { ok: false, status: 500, message: (err as Error).message };
    }
  }

  const feePct = (await getEscrowAccounts()).platform_fee_percent;
  const cleanVerifyNote =
    (options?.verificationNote || '').trim().slice(0, 200) || 'Verified against receiving account statement';
  try {
    const resApprove = await db.transaction(async (tx) => {
      const lockRes = await tx.run(
        `UPDATE orders
         SET payment_status = 'Paid',
             status = 'Approved',
             verified_by_admin_id = ?,
             verified_at = CURRENT_TIMESTAMP,
             verification_note = ?,
             updated_at = CURRENT_TIMESTAMP
         WHERE id = ?
           AND payment_status IN ('Pending Verification', 'Unpaid')
           AND status != 'Cancelled'`,
        adminUser.id,
        cleanVerifyNote,
        orderId
      );
      if (lockRes.changes !== 1) {
        return { ok: false, status: 409, message: 'Order payment was already processed concurrently.' };
      }

      const exactLoc = isAddisAddress(order.city) ? order.subcity_region : order.city;
      for (const item of items) {
        const isPlatform = item.seller_role === 'admin';
        await logDeliveryEvent(
          item.id,
          orderId,
          'admin',
          adminUser.name,
          'payment_verified',
          `${order.payment_method} Ref ${order.payment_reference || 'Verified'} approved — releasing for dispatch`,
          tx
        );

        if (isPlatform) {
          const agent = await autoAssignAgent(item.delivery_region, exactLoc, tx);
          const delStatus = agent ? 'assigned' : 'unassigned';
          await tx.run(`UPDATE order_items SET item_status = ? WHERE id = ?`, delStatus, item.id);
          await tx.run(
            `INSERT INTO deliveries (order_item_id, agent_id, delivery_fee, status, assigned_at)
             VALUES (?, ?, ?, ?, ?)`,
            item.id,
            agent ? agent.id : null,
            item.delivery_fee || 0,
            delStatus,
            agent ? toDbTimestamp() : null
          );

          if (agent) {
            await logDeliveryEvent(
              item.id,
              orderId,
              'system',
              'iSaw market Dispatch',
              'auto_assigned',
              `Auto-assigned to ${agent.name} after payment approval`,
              tx
            );
            await createNotification(
              agent.id,
              `New Delivery Assigned (#${orderId})`,
              `${item.product_name} · ${order.city}${order.subcity_region ? ', ' + order.subcity_region : ''}`,
              'delivery',
              'agent',
              tx
            );
          } else {
            await logDeliveryEvent(
              item.id,
              orderId,
              'system',
              'iSaw market Dispatch',
              'unassigned_alert',
              `No online agent in ${exactLoc || item.delivery_region} — queued for admin assignment`,
              tx
            );
          }
        } else {
          await tx.run(
            `UPDATE order_items SET item_status = 'waiting_seller_shipment', pickup_source = 'seller' WHERE id = ?`,
            item.id
          );
          const grossAmount = Number(item.price_at_purchase) * Number(item.quantity);
          const platformFee = Math.round(((grossAmount * feePct) / 100) * 100) / 100;
          const netPayout = Math.max(0, Math.round((grossAmount - platformFee) * 100) / 100);
          await tx.run(
            insertIgnoreSql(
              `seller_payouts (
                 order_item_id, order_id, seller_id, shop_id,
                 gross_amount, platform_fee, net_payout_amount,
                 buyer_payment_method, buyer_payment_reference,
                 escrow_status, payout_method, payout_account, payout_account_name
               ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'held', ?, ?, ?)`
            ),
            item.id,
            orderId,
            item.seller_id,
            item.shop_id ?? null,
            grossAmount,
            platformFee,
            netPayout,
            order.payment_method,
            order.payment_reference,
            item.payout_method || null,
            item.payout_account_number || null,
            item.payout_account_name || null
          );
          await logDeliveryEvent(
            item.id,
            orderId,
            'system',
            'iSaw market Escrow',
            'escrow_funded',
            `${grossAmount} ETB held in Trade Assurance Escrow (${order.payment_method}${platformFee > 0 ? `, ${platformFee} ETB fee` : ''}) until verified delivery`,
            tx
          );
          await createNotification(
            item.seller_id,
            `Payment Verified & Held in Escrow (#${orderId})`,
            `${item.product_name} (${netPayout} ETB net payout) is funded in Trade Assurance Escrow. Pack and request iSaw market Fleet Pickup.`,
            'order',
            'seller',
            tx
          );
        }
      }

      await logPaymentAudit(
        {
          orderId,
          actorUserId: adminUser.id,
          actorName: adminUser.name,
          actorRole: 'admin',
          action: 'approved',
          paymentMethod: order.payment_method,
          paymentReference: order.payment_reference,
          amountEtb: Number(order.total_amount || 0),
          note: cleanVerifyNote,
          ipAddress: options?.ipAddress || null,
        },
        tx
      );

      await createNotification(
        order.user_id,
        `Payment Verified (#${orderId})`,
        `Your ${order.payment_method} payment was verified and held in iSaw market Trade Assurance Escrow until delivery.`,
        'payment',
        'track',
        tx
      );

      return {
        ok: true,
        status: 200,
        message: `Order #${orderId} (${Number(order.total_amount).toLocaleString()} ETB) verified and released for fulfillment.`,
      };
    });

    if (resApprove.ok) {
      broadcastRealtime('delivery:sync', { kind: 'payment_approved', orderId });
      void sendOrderMilestoneSms({ orderId, eventType: 'payment_approved' }).catch(() => {});
      void sendOrderMilestoneTelegram({ orderId, eventType: 'payment_approved' }).catch(() => {});
    }
    return resApprove;
  } catch (err) {
    return { ok: false, status: 500, message: (err as Error).message };
  }
}

app.patch(
  '/api/admin/orders/:id/verify',
  authenticateToken,
  requireRole('admin'),
  (req: AuthedRequest, res, next) => {
    const ct = String(req.headers['content-type'] || '').toLowerCase();
    if (ct.includes('multipart/form-data')) {
      proofUpload.single('rejection_proof')(req, res, (err) => {
        if (err) {
          res.status(400).json({ error: (err as Error).message || 'Invalid annotated screenshot upload.' });
          return;
        }
        next();
      });
      return;
    }
    next();
  },
  async (req: AuthedRequest, res) => {
    if (!checkRateLimit('admin_verify', req.user!.id, 30, 60_000)) {
      res.status(429).json({ error: 'Too many verification requests. Please slow down.' });
      return;
    }
    const orderId = Number(req.params.id);
    const { action, reason, verified_amount, verified_reference, verification_note } = req.body as {
      action?: 'approve' | 'reject';
      reason?: string;
      verified_amount?: number | string;
      verified_reference?: string;
      verification_note?: string;
    };
    const resolvedAction = action === 'reject' ? 'reject' : 'approve';

    let rejectionProofStoragePath: string | null = null;
    let rejectionProofAbsolutePath: string | null = null;

    if (req.file) {
      if (resolvedAction !== 'reject') {
        res.status(400).json({ error: 'Annotated error screenshot can only be attached when rejecting.' });
        return;
      }
      const detected = detectSafeImageMime(req.file.buffer);
      if (!detected) {
        res.status(400).json({ error: 'Annotated screenshot must be a valid PNG, JPEG, WEBP, or GIF image.' });
        return;
      }
      const filename = `rej-${crypto.randomUUID()}.${detected.ext}`;
      const absPath = path.resolve(privateProofsDir, filename);
      if (!absPath.startsWith(privateProofsDir + path.sep)) {
        res.status(500).json({ error: 'Invalid proof storage path.' });
        return;
      }
      fs.writeFileSync(absPath, req.file.buffer, { mode: 0o600 });
      rejectionProofAbsolutePath = absPath;
      rejectionProofStoragePath = `private:${filename}`;
    }

    const parsedAmount =
      verified_amount !== undefined && verified_amount !== '' ? Number(verified_amount) : undefined;
    const result = await executeOrderPaymentVerification(
      orderId,
      resolvedAction,
      {
        id: req.user!.id,
        name: req.user!.name,
      },
      reason,
      {
        verifiedAmount: parsedAmount,
        verifiedReference: verified_reference,
        verificationNote: verification_note,
        rejectionProofStoragePath,
        ipAddress: getClientIp(req),
        requireRejectReason: true,
      }
    );
    if (!result.ok) {
      if (rejectionProofAbsolutePath && fs.existsSync(rejectionProofAbsolutePath)) {
        try {
          fs.unlinkSync(rejectionProofAbsolutePath);
        } catch {
          // ignore cleanup error
        }
      }
      res.status(result.status).json({ error: result.message });
      return;
    }
    res.json({
      success: true,
      message: result.message,
      rejection_proof_image: rejectionProofStoragePath ? `/api/orders/${orderId}/rejection-proof` : null,
    });
  }
);

app.get('/api/admin/orders/:id/payment-audit', authenticateToken, requireRole('admin'), async (req, res) => {
  const orderId = Number(req.params.id);
  const order = (await db.get(
    `SELECT o.id, o.payment_method, o.payment_status, o.payment_reference, o.total_amount,
            o.proof_image, o.rejection_proof_image, o.proof_sha256, o.verified_at, o.verification_note,
            u_admin.name AS verified_by_admin_name
     FROM orders o
     LEFT JOIN users u_admin ON o.verified_by_admin_id = u_admin.id
     WHERE o.id = ?`,
    orderId
  )) as Record<string, unknown> | undefined;
  if (!order) {
    res.status(404).json({ error: 'Order not found.' });
    return;
  }
  const logs = await db.all(`SELECT * FROM payment_audit_logs WHERE order_id = ? ORDER BY id DESC`, orderId);
  res.json({
    order: {
      ...order,
      proof_image: order.proof_image ? `/api/orders/${orderId}/proof` : null,
      rejection_proof_image: order.rejection_proof_image ? `/api/orders/${orderId}/rejection-proof` : null,
      proof_sha256_short:
        typeof order.proof_sha256 === 'string' && order.proof_sha256 ? order.proof_sha256.slice(0, 12) : null,
    },
    logs,
  });
});

app.get('/api/admin/orders', authenticateToken, requireRole('admin'), async (_req, res) => {
  const orders = (await db.all(
    `SELECT o.*,
            u.name AS buyer_name,
            u.phone AS buyer_phone,
            u.email AS buyer_email,
            u_admin.name AS verified_by_admin_name,
            a.city,
            a.subcity_region,
            a.specific_address,
            a.label AS address_label
     FROM orders o
     JOIN users u ON o.user_id = u.id
     LEFT JOIN users u_admin ON o.verified_by_admin_id = u_admin.id
     JOIN addresses a ON o.address_id = a.id
     ORDER BY o.id DESC
     LIMIT 200`
  )) as Array<Record<string, unknown>>;

  const enriched = await Promise.all(
    orders.map(async (o) => {
      const orderId = Number(o.id);
      const items = await db.all(
        `SELECT oi.*,
                p.name_en AS product_name,
                p.main_image,
                COALESCE(s.shop_name, u_seller.name) AS seller_name,
                d.id AS delivery_id,
                d.status AS delivery_status,
                u_agent.name AS agent_name,
                sp.escrow_status,
                sp.net_payout_amount,
                sp.payout_reference
         FROM order_items oi
         JOIN products p ON oi.product_id = p.id
         JOIN users u_seller ON p.seller_id = u_seller.id
         LEFT JOIN shops s ON s.owner_user_id = p.seller_id
         LEFT JOIN deliveries d ON d.order_item_id = oi.id
         LEFT JOIN users u_agent ON d.agent_id = u_agent.id
         LEFT JOIN seller_payouts sp ON sp.order_item_id = oi.id
         WHERE oi.order_id = ?`,
        orderId
      );
      return {
        ...o,
        proof_image: o.proof_image ? `/api/orders/${orderId}/proof` : null,
        rejection_proof_image: o.rejection_proof_image ? `/api/orders/${orderId}/rejection-proof` : null,
        has_proof: Boolean(o.proof_image),
        buyer_phone_masked: maskPhone(typeof o.buyer_phone === 'string' ? o.buyer_phone : ''),
        items,
      };
    })
  );

  const nonCancelled = orders.filter((o) => o.status !== 'Cancelled');
  const paidOrCompleted = nonCancelled.filter(
    (o) => o.payment_status === 'Paid' || o.status === 'completed'
  );
  const grossGmv = paidOrCompleted.reduce((sum, o) => sum + Number(o.total_amount || 0), 0);

  res.json({
    summary: {
      total_orders: orders.length,
      active_orders: nonCancelled.filter((o) => o.status !== 'completed').length,
      delivered_orders: orders.filter((o) => o.status === 'completed').length,
      cancelled_orders: orders.filter((o) => o.status === 'Cancelled').length,
      pending_verification_count: nonCancelled.filter(
        (o) => o.payment_status === 'Pending Verification'
      ).length,
      gross_gmv_etb: Math.round(grossGmv * 100) / 100,
    },
    orders: enriched,
  });
});

app.post('/api/admin/orders/:id/cancel-refund', authenticateToken, requireRole('admin'), async (req: AuthedRequest, res) => {
  const orderId = Number(req.params.id);
  const { reason } = req.body as { reason?: string };
  const cleanReason = (reason || '').trim();
  if (cleanReason.length < 4) {
    res.status(400).json({ error: 'Enter a cancellation/refund reason (at least 4 characters).' });
    return;
  }

  const order = (await db.get(`SELECT * FROM orders WHERE id = ?`, orderId)) as
    | { id: number; user_id: number; status: string; payment_status: string; payment_method: string; total_amount: number }
    | undefined;
  if (!order) {
    res.status(404).json({ error: 'Order not found.' });
    return;
  }
  if (order.status === 'Cancelled' || order.status === 'completed') {
    res.status(400).json({ error: `Cannot cancel/refund an order with status "${order.status}".` });
    return;
  }

  const items = (await db.all(
    `SELECT oi.id, oi.product_id, oi.quantity, oi.item_status, p.name_en AS product_name, p.seller_id,
            d.id AS delivery_id, d.agent_id
     FROM order_items oi
     JOIN products p ON oi.product_id = p.id
     LEFT JOIN deliveries d ON d.order_item_id = oi.id
     WHERE oi.order_id = ?`,
    orderId
  )) as Array<{
    id: number;
    product_id: number;
    quantity: number;
    item_status: string;
    product_name: string;
    seller_id: number;
    delivery_id: number | null;
    agent_id: number | null;
  }>;

  const hasDeliveredItem = items.some((i) => i.item_status === 'delivered');
  if (hasDeliveredItem) {
    res.status(400).json({ error: 'Cannot cancel an order that already has a delivered item.' });
    return;
  }

  const paidPayout = await db.get(
    `SELECT id FROM seller_payouts WHERE order_id = ? AND escrow_status = 'paid'`,
    orderId
  );
  if (paidPayout) {
    res.status(400).json({ error: 'Seller payout was already disbursed for this order.' });
    return;
  }

  try {
    await db.transaction(async (tx) => {
      await tx.run(
        `UPDATE orders
         SET status = 'Cancelled',
             payment_status = CASE
               WHEN payment_status = 'Paid' THEN 'Refunded'
               WHEN payment_status IN ('Pending Verification', 'Unpaid') THEN 'Cancelled'
               ELSE payment_status
             END,
             updated_at = CURRENT_TIMESTAMP
         WHERE id = ?`,
        orderId
      );

      await tx.run(
        `UPDATE seller_payouts
         SET escrow_status = 'refunded',
             payout_note = COALESCE(?, payout_note),
             updated_at = CURRENT_TIMESTAMP
         WHERE order_id = ? AND escrow_status IN ('held', 'ready_for_payout')`,
        `Refunded by Admin: ${cleanReason}`,
        orderId
      );

      const notifiedSellers = new Set<number>();
      const notifiedAgents = new Set<number>();
      for (const item of items) {
        if (item.item_status === 'cancelled') continue;
        await tx.run(`UPDATE order_items SET item_status = 'cancelled' WHERE id = ?`, item.id);
        await tx.run(`UPDATE products SET stock_qty = stock_qty + ? WHERE id = ?`, item.quantity, item.product_id);
        if (item.delivery_id) {
          await tx.run(`UPDATE deliveries SET status = 'cancelled' WHERE id = ?`, item.delivery_id);
        }
        await logDeliveryEvent(
          item.id,
          orderId,
          'admin',
          req.user!.name,
          'admin_cancelled_refunded',
          `Admin cancelled & refunded Order #${orderId}: ${cleanReason}`,
          tx
        );
        if (item.agent_id && !notifiedAgents.has(item.agent_id)) {
          notifiedAgents.add(item.agent_id);
          await createNotification(
            item.agent_id,
            `Delivery Cancelled (#${orderId})`,
            `Admin cancelled ${item.product_name}: ${cleanReason}`,
            'alert',
            'agent',
            tx
          );
        }
        if (!notifiedSellers.has(item.seller_id)) {
          notifiedSellers.add(item.seller_id);
          await createNotification(
            item.seller_id,
            `Order Cancelled & Escrow Refunded (#${orderId})`,
            `Admin cancelled Order #${orderId}: ${cleanReason}`,
            'alert',
            'seller',
            tx
          );
        }
      }

      await logPaymentAudit(
        {
          orderId,
          actorUserId: req.user!.id,
          actorName: req.user!.name,
          actorRole: 'admin',
          action: 'refunded',
          paymentMethod: order.payment_method,
          paymentReference: null,
          amountEtb: Number(order.total_amount || 0),
          note: cleanReason,
          ipAddress: getClientIp(req),
        },
        tx
      );

      await createNotification(
        order.user_id,
        `Order #${orderId} Cancelled & Refunded`,
        `Operations Admin cancelled Order #${orderId} (${cleanReason}). Held funds are marked for refund and stock restored.`,
        'alert',
        'track',
        tx
      );
    });

    broadcastRealtime('delivery:sync', { kind: 'order_cancelled', orderId });
    void notifyTelegramUser(
      order.user_id,
      'order_cancelled_refunded',
      `⚠️ Order #${orderId} Cancelled & Refunded by Admin\nReason: ${cleanReason}`,
      orderId
    ).catch(() => {});
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

// ============================================================================
// ADMIN AGENTS, REPORTS & STALE SCAN
// ============================================================================

app.get('/api/admin/agents', authenticateToken, requireRole('admin'), async (_req, res) => {
  const agents = await db.all(
    `SELECT u.id, u.name, u.phone, u.email, u.region, u.is_online, u.status,
            SUM(CASE WHEN d.status NOT IN ('delivered','cancelled') THEN 1 ELSE 0 END) AS active_count,
            SUM(CASE WHEN d.status = 'delivered' THEN 1 ELSE 0 END) AS delivered_count
     FROM users u
     LEFT JOIN deliveries d ON d.agent_id = u.id
     WHERE u.role = 'agent'
     GROUP BY u.id, u.name, u.phone, u.email, u.region, u.is_online, u.status
     ORDER BY u.is_online DESC, active_count ASC`
  );
  res.json(agents);
});

app.post('/api/admin/agents', authenticateToken, requireRole('admin'), async (req, res) => {
  const { name, phone, email, region, password } = req.body as {
    name?: string;
    phone?: string;
    email?: string;
    region?: string;
    password?: string;
  };
  if (!name?.trim() || !phone?.trim()) {
    res.status(400).json({ error: 'Agent full name and phone number are required.' });
    return;
  }
  if (!/^(09|07)\d{8}$/.test(phone.trim())) {
    res.status(400).json({ error: 'Phone must be 10 digits starting with 09 or 07.' });
    return;
  }
  if (!password || password.length < 6) {
    res.status(400).json({ error: 'Initial agent password must be at least 6 characters.' });
    return;
  }
  const existing = await db.get(`SELECT id FROM users WHERE phone = ?`, phone.trim());
  if (existing) {
    res.status(409).json({ error: 'An account with this phone number already exists.' });
    return;
  }
  const cleanEmail = email?.trim() ? email.trim().toLowerCase() : null;
  if (cleanEmail) {
    const emailConflict = await db.get(`SELECT id FROM users WHERE lower(email) = lower(?)`, cleanEmail);
    if (emailConflict) {
      res.status(409).json({ error: 'An account with this email already exists.' });
      return;
    }
  }

  const passwordHash = hashPassword(password);
  const result = await db.run(
    `INSERT INTO users (name, phone, email, password_hash, role, region, is_online, status)
     VALUES (?, ?, ?, ?, 'agent', ?, 1, 'active')`,
    name.trim(),
    phone.trim(),
    cleanEmail,
    passwordHash,
    region?.trim() || 'Bole'
  );

  const created = await db.get(
    `SELECT id, name, phone, email, role, region, is_online, status FROM users WHERE id = ?`,
    result.lastInsertRowid
  );
  broadcastRealtime('delivery:sync', { kind: 'agent_created' });
  res.json({ success: true, agent: created });
});

app.post('/api/admin/agents/:id/reset-password', authenticateToken, requireRole('admin'), async (req, res) => {
  const agentId = Number(req.params.id);
  const { password } = req.body as { password?: string };
  if (!password || password.length < 6) {
    res.status(400).json({ error: 'New password must be at least 6 characters.' });
    return;
  }
  const info = await db.run(
    `UPDATE users SET password_hash = ? WHERE id = ? AND role = 'agent'`,
    hashPassword(password),
    agentId
  );
  if (!info.changes) {
    res.status(404).json({ error: 'Agent not found.' });
    return;
  }
  res.json({ success: true });
});

app.patch('/api/admin/agents/:id/status', authenticateToken, requireRole('admin'), async (req, res) => {
  const agentId = Number(req.params.id);
  const { status, region } = req.body as { status?: string; region?: string };
  if (status && !['active', 'suspended', 'inactive'].includes(status)) {
    res.status(400).json({ error: 'Invalid status.' });
    return;
  }
  await db.run(
    `UPDATE users SET status = COALESCE(?, status), region = COALESCE(?, region) WHERE id = ? AND role = 'agent'`,
    status || null,
    region !== undefined ? region : null,
    agentId
  );
  broadcastRealtime('delivery:sync', { kind: 'agent_updated', agentId });
  res.json({ success: true });
});

app.get('/api/admin/reports', authenticateToken, requireRole('admin'), async (_req, res) => {
  const rows = await db.all(
    `SELECT r.*, u_agent.name AS agent_name, u_agent.phone AS agent_phone,
            oi.order_id, p.name_en AS product_name,
            u_buyer.name AS buyer_name, u_buyer.phone AS buyer_phone
     FROM delivery_reports r
     JOIN users u_agent ON r.agent_id = u_agent.id
     JOIN order_items oi ON r.order_item_id = oi.id
     JOIN products p ON oi.product_id = p.id
     JOIN orders o ON oi.order_id = o.id
     JOIN users u_buyer ON o.user_id = u_buyer.id
     ORDER BY r.resolved ASC, r.id DESC`
  );
  res.json(rows);
});

app.patch('/api/admin/reports/:id/resolve', authenticateToken, requireRole('admin'), async (req: AuthedRequest, res) => {
  const reportId = Number(req.params.id);
  const { resolution_note } = req.body as { resolution_note?: string };
  const report = (await db.get(
    `SELECT r.*, oi.order_id FROM delivery_reports r JOIN order_items oi ON r.order_item_id = oi.id WHERE r.id = ?`,
    reportId
  )) as { id: number; order_item_id: number; order_id: number; agent_id: number } | undefined;

  if (!report) {
    res.status(404).json({ error: 'Report not found.' });
    return;
  }

  await db.run(
    `UPDATE delivery_reports SET resolved = 1, resolution_note = ?, resolved_at = CURRENT_TIMESTAMP WHERE id = ?`,
    resolution_note?.trim() || 'Resolved by operations admin',
    reportId
  );
  await logDeliveryEvent(
    report.order_item_id,
    report.order_id,
    'admin',
    req.user!.name,
    'report_resolved',
    resolution_note?.trim() || 'Delivery issue resolved by admin'
  );
  await createNotification(
    report.agent_id,
    `Issue Resolved (#${report.order_id})`,
    resolution_note?.trim() || 'Admin resolved your reported delivery issue.',
    'delivery',
    'agent'
  );

  broadcastRealtime('delivery:sync', { kind: 'report_resolved', orderId: report.order_id, orderItemId: report.order_item_id });
  res.json({ success: true });
});

// ============================================================================
// ADMIN USERS & ROLE GOVERNANCE
// ============================================================================

app.get('/api/admin/users', authenticateToken, requireRole('admin'), async (_req, res) => {
  const users = (await db.all(
    `SELECT u.id, u.name, u.phone, u.email, u.role, u.region, u.pickup_address,
            u.is_online, u.status, u.suspend_reason, u.auth_provider,
            u.telegram_username,
            CASE WHEN u.telegram_chat_id IS NOT NULL AND u.telegram_chat_id != '' THEN 1 ELSE 0 END AS telegram_linked,
            u.created_at,
            s.id AS shop_id,
            s.shop_name,
            s.status AS shop_status,
            (SELECT COUNT(*) FROM orders o WHERE o.user_id = u.id) AS orders_count
     FROM users u
     LEFT JOIN shops s ON s.owner_user_id = u.id
     ORDER BY
       CASE u.role WHEN 'admin' THEN 1 WHEN 'agent' THEN 2 WHEN 'seller' THEN 3 ELSE 4 END,
       u.id DESC`
  )) as Array<{ role: string; status: string; telegram_linked: number }>;

  res.json({
    summary: {
      total: users.length,
      admins: users.filter((u) => u.role === 'admin').length,
      sellers: users.filter((u) => u.role === 'seller' || Boolean((u as Record<string, unknown>).shop_id)).length,
      agents: users.filter((u) => u.role === 'agent').length,
      customers: users.filter((u) => u.role === 'customer').length,
      suspended: users.filter((u) => u.status === 'suspended').length,
      telegram_linked: users.filter((u) => Number(u.telegram_linked) === 1).length,
    },
    users,
  });
});

app.patch('/api/admin/users/:id/moderate', authenticateToken, requireRole('admin'), async (req: AuthedRequest, res) => {
  const targetId = Number(req.params.id);
  if (!Number.isInteger(targetId) || targetId <= 0) {
    res.status(400).json({ error: 'Invalid user ID.' });
    return;
  }

  const target = (await db.get(`SELECT id, name, role, status FROM users WHERE id = ?`, targetId)) as
    | { id: number; name: string; role: string; status: string }
    | undefined;
  if (!target) {
    res.status(404).json({ error: 'User not found.' });
    return;
  }

  const { role, status, suspend_reason, region } = req.body as {
    role?: string;
    status?: string;
    suspend_reason?: string | null;
    region?: string | null;
  };

  if (role !== undefined && !['customer', 'seller', 'agent', 'admin'].includes(role)) {
    res.status(400).json({ error: 'Invalid role.' });
    return;
  }
  if (status !== undefined && !['active', 'suspended', 'inactive'].includes(status)) {
    res.status(400).json({ error: 'Invalid status.' });
    return;
  }

  const nextRole = role ?? target.role;
  const nextStatus = status ?? target.status;

  if (targetId === req.user!.id) {
    if (nextRole !== 'admin') {
      res.status(400).json({ error: 'You cannot remove your own Admin role.' });
      return;
    }
    if (nextStatus !== 'active') {
      res.status(400).json({ error: 'You cannot suspend or deactivate your own Admin account.' });
      return;
    }
  }

  if (target.role === 'admin' && (nextRole !== 'admin' || nextStatus !== 'active')) {
    const otherActiveAdmins = (
      (await db.get(
        `SELECT COUNT(*) AS c FROM users WHERE role = 'admin' AND status = 'active' AND id != ?`,
        targetId
      )) as { c: number }
    ).c;
    if (otherActiveAdmins === 0) {
      res.status(400).json({ error: 'Cannot remove or suspend the last active Operations Admin.' });
      return;
    }
  }

  if (nextStatus === 'suspended' && !(suspend_reason || '').trim()) {
    res.status(400).json({ error: 'Provide a suspension reason for the audit log.' });
    return;
  }

  const nextReason =
    nextStatus === 'active'
      ? null
      : suspend_reason !== undefined
      ? suspend_reason?.trim() || null
      : undefined;

  await db.run(
    `UPDATE users
     SET role = ?,
         status = ?,
         suspend_reason = CASE WHEN ? = '__KEEP__' THEN suspend_reason ELSE ? END,
         region = CASE WHEN ? = '__KEEP__' THEN region ELSE ? END
     WHERE id = ?`,
    nextRole,
    nextStatus,
    nextReason === undefined ? '__KEEP__' : 'SET',
    nextReason ?? null,
    region === undefined ? '__KEEP__' : 'SET',
    region?.trim() || null,
    targetId
  );

  if (nextStatus === 'suspended') {
    await createNotification(
      targetId,
      'Account Suspended by Admin',
      `Your account was suspended: ${(suspend_reason || '').trim()}`,
      'alert',
      'shop'
    );
  } else if (target.status === 'suspended' && nextStatus === 'active') {
    await createNotification(
      targetId,
      'Account Reactivated',
      'Your iSaw market account has been restored by Operations Admin.',
      'system',
      'shop'
    );
  }

  broadcastRealtime('delivery:sync', { kind: 'user_moderated', userId: targetId });
  res.json({ success: true });
});

app.post('/api/admin/users/:id/reset-password', authenticateToken, requireRole('admin'), async (req, res) => {
  const targetId = Number(req.params.id);
  const { password } = req.body as { password?: string };
  if (!password || password.length < 6) {
    res.status(400).json({ error: 'New password must be at least 6 characters.' });
    return;
  }
  const info = await db.run(`UPDATE users SET password_hash = ? WHERE id = ?`, hashPassword(password), targetId);
  if (!info.changes) {
    res.status(404).json({ error: 'User not found.' });
    return;
  }
  res.json({ success: true });
});

// ============================================================================
// ADMIN WHOLESALE TRADE (RFQS & BUYER-SUPPLIER INQUIRIES)
// ============================================================================

app.get('/api/admin/trade', authenticateToken, requireRole('admin'), async (_req, res) => {
  const rfqs = (await db.all(
    `SELECT r.*, u.name AS buyer_name, u.phone AS buyer_phone
     FROM rfqs r
     JOIN users u ON r.buyer_id = u.id
     ORDER BY CASE r.status WHEN 'open' THEN 1 WHEN 'quoted' THEN 2 WHEN 'accepted' THEN 3 ELSE 4 END, r.id DESC
     LIMIT 100`
  )) as Array<Record<string, unknown>>;

  const enrichedRfqs = await Promise.all(
    rfqs.map(async (r) => {
      const quotes = await db.all(
        `SELECT q.*, u.name AS seller_name, s.shop_name, s.city AS shop_city,
                p.name_en AS product_name
         FROM rfq_quotes q
         JOIN users u ON q.seller_id = u.id
         LEFT JOIN shops s ON s.owner_user_id = q.seller_id
         LEFT JOIN products p ON q.product_id = p.id
         WHERE q.rfq_id = ?
         ORDER BY q.id DESC`,
        Number(r.id)
      );
      return { ...r, quote_count: quotes.length, quotes };
    })
  );

  const inquiries = (await db.all(
    `SELECT si.*, u_buyer.name AS buyer_name, u_seller.name AS seller_name,
            s.shop_name, p.name_en AS product_name
     FROM supplier_inquiries si
     JOIN users u_buyer ON si.buyer_id = u_buyer.id
     JOIN users u_seller ON si.seller_id = u_seller.id
     LEFT JOIN shops s ON s.owner_user_id = si.seller_id
     LEFT JOIN products p ON si.product_id = p.id
     ORDER BY si.updated_at DESC, si.id DESC
     LIMIT 100`
  )) as Array<Record<string, unknown>>;

  const enrichedInquiries = await Promise.all(
    inquiries.map(async (inq) => ({
      ...inq,
      messages: await db.all(
        `SELECT im.*, u.name AS sender_name, u.role AS sender_role
         FROM inquiry_messages im
         JOIN users u ON im.sender_id = u.id
         WHERE im.inquiry_id = ?
         ORDER BY im.id ASC`,
        Number(inq.id)
      ),
    }))
  );

  res.json({
    summary: {
      total_rfqs: rfqs.length,
      open_rfqs: rfqs.filter((r) => r.status === 'open' || r.status === 'quoted').length,
      accepted_rfqs: rfqs.filter((r) => r.status === 'accepted').length,
      total_inquiries: inquiries.length,
      open_inquiries: inquiries.filter((i) => i.status === 'open').length,
    },
    rfqs: enrichedRfqs,
    inquiries: enrichedInquiries,
  });
});

app.post('/api/admin/inquiries/:id/close', authenticateToken, requireRole('admin'), async (req, res) => {
  const inquiryId = Number(req.params.id);
  const existing = await db.get(`SELECT id FROM supplier_inquiries WHERE id = ?`, inquiryId);
  if (!existing) {
    res.status(404).json({ error: 'Inquiry thread not found.' });
    return;
  }
  await db.run(
    `UPDATE supplier_inquiries SET status = 'closed', updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
    inquiryId
  );
  broadcastRealtime('delivery:sync', { kind: 'inquiry_closed', inquiryId });
  res.json({ success: true });
});

// ============================================================================
// ADMIN SHOP MODERATION & LISTING CONTROLS
// ============================================================================

app.get('/api/admin/shops', authenticateToken, requireRole('admin'), async (_req, res) => {
  const shops = (await db.all(
    `SELECT s.*,
            u.name AS owner_name,
            u.phone AS owner_phone,
            u.email AS owner_email,
            u.role AS owner_role,
            u.status AS owner_status,
            u_mod.name AS moderated_by_name,
            (SELECT COUNT(*) FROM products p WHERE p.seller_id = s.owner_user_id) AS product_count,
            (SELECT COUNT(*) FROM products p WHERE p.seller_id = s.owner_user_id AND p.is_active = 1) AS active_product_count,
            (SELECT COUNT(DISTINCT oi.order_id)
             FROM order_items oi
             JOIN products p ON oi.product_id = p.id
             WHERE p.seller_id = s.owner_user_id) AS order_count,
            (SELECT COALESCE(SUM(oi.price_at_purchase * oi.quantity), 0)
             FROM order_items oi
             JOIN products p ON oi.product_id = p.id
             WHERE p.seller_id = s.owner_user_id AND oi.item_status != 'cancelled') AS gross_sales_etb,
            (SELECT COALESCE(SUM(sp.net_payout_amount), 0)
             FROM seller_payouts sp
             WHERE sp.seller_id = s.owner_user_id AND sp.escrow_status = 'held') AS held_escrow_etb,
            (SELECT COALESCE(SUM(sp.net_payout_amount), 0)
             FROM seller_payouts sp
             WHERE sp.seller_id = s.owner_user_id AND sp.escrow_status = 'ready_for_payout') AS ready_escrow_etb,
            (SELECT COUNT(*)
             FROM bypass_reports br
             WHERE (br.shop_id = s.id OR br.reported_user_id = s.owner_user_id)
               AND br.status = 'open') AS open_bypass_reports
     FROM shops s
     JOIN users u ON s.owner_user_id = u.id
     LEFT JOIN users u_mod ON s.moderated_by_admin_id = u_mod.id
     ORDER BY
       CASE s.status WHEN 'suspended' THEN 0 WHEN 'paused' THEN 1 ELSE 2 END,
       s.is_verified ASC,
       s.id DESC`
  )) as Array<Record<string, unknown>>;

  const summary = {
    total_shops: shops.length,
    active_shops: shops.filter((s) => s.status === 'active').length,
    verified_shops: shops.filter((s) => Number(s.is_verified) === 1).length,
    unverified_shops: shops.filter((s) => Number(s.is_verified) !== 1).length,
    paused_shops: shops.filter((s) => s.status === 'paused').length,
    suspended_shops: shops.filter((s) => s.status === 'suspended').length,
  };

  res.json({ summary, shops });
});

app.patch('/api/admin/shops/:id/moderate', authenticateToken, requireRole('admin'), async (req: AuthedRequest, res) => {
  const shopId = Number(req.params.id);
  if (!Number.isInteger(shopId) || shopId <= 0) {
    res.status(400).json({ error: 'Invalid shop ID.' });
    return;
  }

  const { status, is_verified, moderation_note } = req.body as {
    status?: string;
    is_verified?: boolean | number;
    moderation_note?: string | null;
  };

  if (status !== undefined && !['active', 'paused', 'suspended'].includes(status)) {
    res.status(400).json({ error: 'Status must be active, paused, or suspended.' });
    return;
  }

  const shop = (await db.get(
    `SELECT s.*, u.role AS owner_role, u.name AS owner_name
     FROM shops s
     JOIN users u ON s.owner_user_id = u.id
     WHERE s.id = ?`,
    shopId
  )) as
    | {
        id: number;
        owner_user_id: number;
        shop_name: string;
        status: string;
        is_verified: number;
        moderation_note: string | null;
        owner_role: string;
        owner_name: string;
      }
    | undefined;

  if (!shop) {
    res.status(404).json({ error: 'Shop not found.' });
    return;
  }

  if (shop.owner_role === 'admin' && status === 'suspended') {
    res.status(400).json({ error: 'The flagship Operations Admin shop cannot be suspended.' });
    return;
  }

  const cleanNote =
    moderation_note !== undefined
      ? moderation_note?.trim() || null
      : status === 'active'
      ? null
      : shop.moderation_note;

  if (status === 'suspended' && (!cleanNote || cleanNote.length < 5)) {
    res.status(400).json({
      error: 'Please enter a moderation reason (at least 5 characters) when suspending a shop.',
    });
    return;
  }

  const nextStatus = status ?? shop.status;
  const nextVerified =
    is_verified === undefined ? shop.is_verified : is_verified ? 1 : 0;

  await db.run(
    `UPDATE shops
     SET status = ?,
         is_verified = ?,
         moderation_note = ?,
         moderated_by_admin_id = ?,
         moderated_at = CURRENT_TIMESTAMP,
         updated_at = CURRENT_TIMESTAMP
     WHERE id = ?`,
    nextStatus,
    nextVerified,
    cleanNote,
    req.user!.id,
    shopId
  );

  const changes: string[] = [];
  if (status !== undefined && status !== shop.status) {
    changes.push(`status set to ${nextStatus.toUpperCase()}`);
  }
  if (is_verified !== undefined && nextVerified !== shop.is_verified) {
    changes.push(nextVerified ? 'verified badge granted' : 'verified badge removed');
  }
  if (changes.length === 0 && moderation_note !== undefined) {
    changes.push('moderation note updated');
  }

  if (changes.length > 0 && shop.owner_user_id !== req.user!.id) {
    const title =
      nextStatus === 'suspended'
        ? `Shop Suspended: ${shop.shop_name}`
        : `Shop Moderation Update: ${shop.shop_name}`;
    const noteSuffix = cleanNote ? ` Reason: ${cleanNote}` : '';
    await createNotification(
      shop.owner_user_id,
      title,
      `Operations Admin updated your shop (${changes.join(', ')}).${noteSuffix}`,
      'system',
      'seller'
    );
  }

  broadcastRealtime('delivery:sync', { kind: 'shop_moderated', shopId });
  const updated = await db.get(
    `SELECT s.*, u.name AS owner_name, u.phone AS owner_phone, u.email AS owner_email, u.role AS owner_role, u.status AS owner_status,
            u_mod.name AS moderated_by_name
     FROM shops s
     JOIN users u ON s.owner_user_id = u.id
     LEFT JOIN users u_mod ON s.moderated_by_admin_id = u_mod.id
     WHERE s.id = ?`,
    shopId
  );
  res.json({ success: true, shop: updated });
});

app.get('/api/admin/shops/:id/products', authenticateToken, requireRole('admin'), async (req, res) => {
  const shopId = Number(req.params.id);
  const shop = (await db.get(`SELECT id, owner_user_id, shop_name FROM shops WHERE id = ?`, shopId)) as
    | { id: number; owner_user_id: number; shop_name: string }
    | undefined;
  if (!shop) {
    res.status(404).json({ error: 'Shop not found.' });
    return;
  }

  const products = await db.all(
    `SELECT id, name_en, name_am, category, \`condition\`, base_price, stock_qty, main_image, delivery_type, is_active, created_at
     FROM products
     WHERE seller_id = ?
     ORDER BY is_active DESC, id DESC`,
    shop.owner_user_id
  );

  res.json({ shop, products });
});

app.patch('/api/admin/products/:productId/moderate', authenticateToken, requireRole('admin'), async (req: AuthedRequest, res) => {
  const productId = Number(req.params.productId);
  if (!Number.isInteger(productId) || productId <= 0) {
    res.status(400).json({ error: 'Invalid product ID.' });
    return;
  }

  const { is_active, reason } = req.body as { is_active?: boolean | number; reason?: string };
  if (is_active === undefined) {
    res.status(400).json({ error: 'is_active is required.' });
    return;
  }

  const product = (await db.get(
    `SELECT id, seller_id, name_en, is_active FROM products WHERE id = ?`,
    productId
  )) as { id: number; seller_id: number; name_en: string; is_active: number } | undefined;

  if (!product) {
    res.status(404).json({ error: 'Product not found.' });
    return;
  }

  const nextActive = is_active ? 1 : 0;
  await db.run(`UPDATE products SET is_active = ? WHERE id = ?`, nextActive, productId);

  if (product.seller_id !== req.user!.id) {
    const cleanReason = reason?.trim();
    await createNotification(
      product.seller_id,
      nextActive ? `Listing Restored: ${product.name_en}` : `Listing Paused by Moderation: ${product.name_en}`,
      nextActive
        ? `Operations Admin restored your listing "${product.name_en}" to the storefront.`
        : `Operations Admin hid your listing "${product.name_en}" from the storefront.${cleanReason ? ` Reason: ${cleanReason}` : ''}`,
      'system',
      'seller'
    );
  }

  broadcastRealtime('delivery:sync', { kind: 'product_moderated', productId });
  res.json({ success: true, product_id: productId, is_active: nextActive });
});

app.get('/api/admin/export-sql', authenticateToken, requireRole('admin'), async (_req, res) => {
  const sql = await generateSqlDump();
  res.setHeader('Content-Type', 'application/sql; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="isaw-market-backup.sql"');
  res.send(sql);
});

app.get('/api/admin/export-mysql', authenticateToken, requireRole('admin'), async (_req, res) => {
  const sql = await generateMySqlDump();
  res.setHeader('Content-Type', 'application/sql; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="isaw-market-mysql.sql"');
  res.send(sql);
});

async function runStaleDeliveryScan(): Promise<{ staleAssigned: number; unassignedAlerts: number }> {
  const cutoff24h = toDbTimestamp(Date.now() - 24 * 3600_000);
  const cutoff6h = toDbTimestamp(Date.now() - 6 * 3600_000);

  const staleAssigned = (await db.all(
    `SELECT d.id, d.agent_id, oi.order_id, p.name_en AS product_name
     FROM deliveries d
     JOIN order_items oi ON oi.id = d.order_item_id
     JOIN products p ON oi.product_id = p.id
     WHERE d.status = 'assigned'
       AND d.created_at < ?`,
    cutoff24h
  )) as Array<{ id: number; agent_id: number | null; order_id: number; product_name: string }>;

  for (const row of staleAssigned) {
    if (row.agent_id) {
      await createNotification(
        row.agent_id,
        `Pickup Reminder (#${row.order_id})`,
        `${row.product_name} has been waiting >24h for pickup.`,
        'alert',
        'agent'
      );
    }
  }

  const unassignedOld = (await db.all(
    `SELECT d.id, oi.order_id, p.name_en AS product_name
     FROM deliveries d
     JOIN order_items oi ON oi.id = d.order_item_id
     JOIN products p ON oi.product_id = p.id
     WHERE d.agent_id IS NULL
       AND d.status = 'unassigned'
       AND d.created_at < ?`,
    cutoff6h
  )) as Array<{ id: number; order_id: number; product_name: string }>;

  for (const row of unassignedOld) {
    await notifyAdmins(
      `Stale Unassigned Delivery (#${row.order_id})`,
      `${row.product_name} has waited >6h without an assigned agent.`,
      'alert',
      'admin'
    );
  }

  return { staleAssigned: staleAssigned.length, unassignedAlerts: unassignedOld.length };
}

app.post('/api/admin/scan-stale', authenticateToken, requireRole('admin'), async (_req, res) => {
  const result = await runStaleDeliveryScan();
  if (result.staleAssigned > 0 || result.unassignedAlerts > 0) {
    broadcastRealtime('delivery:sync', { kind: 'stale_scan' });
  }
  res.json({ success: true, ...result });
});

// ============================================================================
// NOTIFICATIONS
// ============================================================================

app.get('/api/notifications', authenticateToken, async (req: AuthedRequest, res) => {
  const rows = await db.all(
    `SELECT * FROM notifications WHERE user_id = ? ORDER BY id DESC LIMIT 30`,
    req.user!.id
  );
  res.json(rows);
});

app.patch('/api/notifications/:id/read', authenticateToken, async (req: AuthedRequest, res) => {
  await db.run(
    `UPDATE notifications SET is_read = 1 WHERE id = ? AND user_id = ?`,
    Number(req.params.id),
    req.user!.id
  );
  res.json({ success: true });
});

app.post('/api/notifications/read-all', authenticateToken, async (req: AuthedRequest, res) => {
  await db.run(`UPDATE notifications SET is_read = 1 WHERE user_id = ?`, req.user!.id);
  res.json({ success: true });
});

// ============================================================================
// GEMINI AI ASSISTANT & GOOGLE SEARCH GROUNDING
// ============================================================================

app.post('/api/gemini/chat', async (req, res) => {
  const { message, history, rolePreset, useSearch } = req.body as {
    message?: string;
    history?: ChatTurnInput[];
    rolePreset?: ChatRolePreset;
    useSearch?: boolean;
  };

  if (!message || !message.trim()) {
    res.status(400).json({ error: 'Message is required.' });
    return;
  }

  let userId: number | undefined;
  const authHeader = req.headers.authorization;
  const token = authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : null;
  if (token) {
    const decoded = verifyToken(token);
    if (decoded) userId = decoded.id;
  }

  const safePreset: ChatRolePreset =
    rolePreset === 'logistics' || rolePreset === 'research' || rolePreset === 'fast'
      ? rolePreset
      : 'advisor';

  try {
    const result = await runMarketplaceChat({
      message: message.trim(),
      history: Array.isArray(history) ? history : [],
      rolePreset: safePreset,
      useSearch: !!useSearch,
      userId,
    });
    res.json(result);
  } catch (err) {
    const status = err instanceof GeminiApiError ? err.statusCode : 502;
    res.status(status).json({ error: (err as Error).message || 'Assistant request failed.' });
  }
});

app.post('/api/gemini/product-research', async (req, res) => {
  const { product_id, question } = req.body as { product_id?: number; question?: string };
  if (!product_id) {
    res.status(400).json({ error: 'product_id is required.' });
    return;
  }

  const product = (await db.get(
    `SELECT id, name_en, category, base_price FROM products WHERE id = ?`,
    Number(product_id)
  )) as { id: number; name_en: string; category: string; base_price: number } | undefined;

  if (!product) {
    res.status(404).json({ error: 'Product not found.' });
    return;
  }

  try {
    const result = await runProductSearchResearch({
      productName: product.name_en,
      category: product.category,
      priceEtb: product.base_price,
      question,
    });
    res.json(result);
  } catch (err) {
    const status = err instanceof GeminiApiError ? err.statusCode : 502;
    res.status(status).json({ error: (err as Error).message || 'Product research failed.' });
  }
});

app.post('/api/gemini/draft-product', authenticateToken, requireSellerAccess, async (req, res) => {
  const { title_hint, notes, category, condition } = req.body as {
    title_hint?: string;
    notes?: string;
    category?: string;
    condition?: string;
  };
  if (!title_hint?.trim()) {
    res.status(400).json({ error: 'Enter a product title or idea first.' });
    return;
  }
  try {
    const draft = await draftProductListing({
      titleHint: title_hint.trim(),
      notes: notes?.trim(),
      category,
      condition,
    });
    res.json(draft);
  } catch (err) {
    const status = err instanceof GeminiApiError ? err.statusCode : 502;
    res.status(status).json({ error: (err as Error).message || 'Could not draft product details.' });
  }
});

// ============================================================================
// ADMIN ESCROW LEDGER & SELLER PAYOUT DISBURSEMENT
// ============================================================================

app.get('/api/admin/escrow', authenticateToken, requireRole('admin'), async (_req, res) => {
  const payouts = (await db.all(
    `SELECT sp.*,
            oi.quantity, oi.price_at_purchase, oi.item_status,
            p.name_en AS product_name, p.main_image,
            o.payment_method AS order_payment_method,
            o.created_at AS order_created_at,
            u_seller.name AS seller_name, u_seller.phone AS seller_phone,
            s.shop_name,
            s.payout_method AS shop_payout_method,
            s.payout_account_number AS shop_payout_account_number,
            s.payout_account_name AS shop_payout_account_name,
            u_buyer.name AS buyer_name,
            u_admin.name AS released_by_name
     FROM seller_payouts sp
     JOIN order_items oi ON sp.order_item_id = oi.id
     JOIN products p ON oi.product_id = p.id
     JOIN orders o ON sp.order_id = o.id
     JOIN users u_seller ON sp.seller_id = u_seller.id
     JOIN users u_buyer ON o.user_id = u_buyer.id
     LEFT JOIN shops s ON s.owner_user_id = sp.seller_id
     LEFT JOIN users u_admin ON sp.released_by_admin_id = u_admin.id
     ORDER BY
       CASE sp.escrow_status
         WHEN 'ready_for_payout' THEN 1
         WHEN 'held' THEN 2
         WHEN 'paid' THEN 3
         ELSE 4
       END,
       sp.id DESC`
  )) as Array<Record<string, unknown>>;

  let heldAmount = 0;
  let heldCount = 0;
  let readyAmount = 0;
  let readyCount = 0;
  let paidAmount = 0;
  let paidCount = 0;
  let refundedAmount = 0;

  for (const row of payouts) {
    const amt = Number(row.net_payout_amount || 0);
    if (row.escrow_status === 'held') {
      heldAmount += amt;
      heldCount += 1;
    } else if (row.escrow_status === 'ready_for_payout') {
      readyAmount += amt;
      readyCount += 1;
    } else if (row.escrow_status === 'paid') {
      paidAmount += amt;
      paidCount += 1;
    } else if (row.escrow_status === 'refunded') {
      refundedAmount += amt;
    }
  }

  res.json({
    accounts: await getEscrowAccounts(),
    summary: {
      held_amount: heldAmount,
      held_count: heldCount,
      ready_amount: readyAmount,
      ready_count: readyCount,
      paid_amount: paidAmount,
      paid_count: paidCount,
      refunded_amount: refundedAmount,
    },
    payouts,
  });
});

app.post('/api/admin/payouts/:id/release', authenticateToken, requireRole('admin'), async (req: AuthedRequest, res) => {
  const payoutId = Number(req.params.id);
  const { payout_reference, payout_note } = req.body as {
    payout_reference?: string;
    payout_note?: string;
  };

  const cleanRef = (payout_reference || '').trim();
  if (cleanRef.length < 3) {
    res.status(400).json({ error: 'Enter the Telebirr or CBE transfer reference ID (min 3 characters).' });
    return;
  }

  const row = (await db.get(
    `SELECT sp.*,
            p.name_en AS product_name,
            s.payout_method AS shop_payout_method,
            s.payout_account_number AS shop_payout_account_number,
            s.payout_account_name AS shop_payout_account_name,
            u_seller.name AS seller_name,
            u_seller.phone AS seller_phone
     FROM seller_payouts sp
     JOIN order_items oi ON sp.order_item_id = oi.id
     JOIN products p ON oi.product_id = p.id
     JOIN users u_seller ON sp.seller_id = u_seller.id
     LEFT JOIN shops s ON s.owner_user_id = sp.seller_id
     WHERE sp.id = ?`,
    payoutId
  )) as
    | {
        id: number;
        order_item_id: number;
        order_id: number;
        seller_id: number;
        net_payout_amount: number;
        escrow_status: string;
        payout_method: string | null;
        payout_account: string | null;
        payout_account_name: string | null;
        shop_payout_method: string | null;
        shop_payout_account_number: string | null;
        shop_payout_account_name: string | null;
        product_name: string;
        seller_name: string;
        seller_phone: string;
      }
    | undefined;

  if (!row) {
    res.status(404).json({ error: 'Escrow payout record not found.' });
    return;
  }
  if (row.escrow_status !== 'ready_for_payout') {
    res.status(400).json({
      error:
        row.escrow_status === 'held'
          ? 'Cannot release payout while order is still Held in Escrow. Delivery must be verified first.'
          : `Payout already processed (${row.escrow_status}).`,
    });
    return;
  }

  const finalMethod = row.shop_payout_method || row.payout_method || 'Telebirr';
  const finalAccount = row.shop_payout_account_number || row.payout_account || row.seller_phone;
  const finalAccountName = row.shop_payout_account_name || row.payout_account_name || row.seller_name;

  try {
    const txRes = await db.transaction(async (tx) => {
      const updated = await tx.run(
        `UPDATE seller_payouts
         SET escrow_status = 'paid',
             payout_method = ?,
             payout_account = ?,
             payout_account_name = ?,
             payout_reference = ?,
             payout_note = ?,
             released_by_admin_id = ?,
             released_at = CURRENT_TIMESTAMP,
             updated_at = CURRENT_TIMESTAMP
         WHERE id = ? AND escrow_status = 'ready_for_payout'`,
        finalMethod,
        finalAccount,
        finalAccountName,
        cleanRef,
        payout_note?.trim() || null,
        req.user!.id,
        payoutId
      );

      if (updated.changes === 0) {
        return { conflict: true };
      }

      await logDeliveryEvent(
        row.order_item_id,
        row.order_id,
        'admin',
        req.user!.name,
        'payout_released',
        `Admin released ${row.net_payout_amount} ETB to ${finalMethod} ${finalAccount} (Ref: ${cleanRef})`,
        tx
      );
      await createNotification(
        row.seller_id,
        `Payout Sent: ${row.net_payout_amount} ETB (#${row.order_id})`,
        `${row.product_name} earnings were sent to your ${finalMethod} (${finalAccount}). Ref: ${cleanRef}.`,
        'payment',
        'seller',
        tx
      );

      return { conflict: false };
    });

    if (txRes.conflict) {
      res.status(409).json({ error: 'Payout status changed concurrently. Please refresh.' });
      return;
    }

    broadcastRealtime('delivery:sync', { kind: 'payout_released', orderId: row.order_id, payoutId });
    void notifyTelegramUser(
      row.seller_id,
      'payout_released',
      `💸 Escrow Payout Released for Order #${row.order_id}\nAmount: ${Number(row.net_payout_amount).toLocaleString()} ETB\nSent to: ${finalMethod} (${finalAccount})\nRef: ${cleanRef}`,
      row.order_id
    ).catch(() => {});
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

// ============================================================================
// ADMIN SMS ALERTS & OUTBOX LOGS
// ============================================================================

app.get('/api/admin/sms', authenticateToken, requireRole('admin'), async (_req, res) => {
  const config = await getSmsConfig();
  const logs = (await db.all(`SELECT * FROM sms_logs ORDER BY id DESC LIMIT 200`)) as Array<{ status: string }>;

  const summary = {
    total: logs.length,
    sent: logs.filter((l) => l.status === 'sent').length,
    logged_only: logs.filter((l) => l.status === 'logged_only').length,
    failed: logs.filter((l) => l.status === 'failed').length,
  };

  res.json({ config, summary, logs });
});

app.patch('/api/admin/sms/settings', authenticateToken, requireRole('admin'), async (req, res) => {
  const body = req.body as {
    sms_enabled?: boolean;
    sms_admin_phones?: string;
    sms_notify_admin_on_order?: boolean;
    sms_notify_buyer_on_order?: boolean;
    sms_notify_buyer_on_status?: boolean;
    sms_notify_seller_on_order?: boolean;
  };

  let cleanPhones = '';
  if (body.sms_admin_phones !== undefined) {
    const parts = String(body.sms_admin_phones || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const normalized: string[] = [];
    for (const p of parts) {
      const local = normalizeLocalEthiopianPhone(p);
      if (!local) {
        res.status(400).json({
          error: `Invalid Ethiopian phone "${p}". Use 09XXXXXXXX, 07XXXXXXXX, or +2519XXXXXXXX.`,
        });
        return;
      }
      if (!normalized.includes(local)) normalized.push(local);
    }
    cleanPhones = normalized.join(', ');
  }

  await db.transaction(async (tx) => {
    if (body.sms_enabled !== undefined) {
      await upsertPlatformSetting('sms_enabled', body.sms_enabled ? '1' : '0', tx);
    }
    if (body.sms_admin_phones !== undefined) {
      await upsertPlatformSetting('sms_admin_phones', cleanPhones, tx);
    }
    if (body.sms_notify_admin_on_order !== undefined) {
      await upsertPlatformSetting('sms_notify_admin_on_order', body.sms_notify_admin_on_order ? '1' : '0', tx);
    }
    if (body.sms_notify_buyer_on_order !== undefined) {
      await upsertPlatformSetting('sms_notify_buyer_on_order', body.sms_notify_buyer_on_order ? '1' : '0', tx);
    }
    if (body.sms_notify_buyer_on_status !== undefined) {
      await upsertPlatformSetting('sms_notify_buyer_on_status', body.sms_notify_buyer_on_status ? '1' : '0', tx);
    }
    if (body.sms_notify_seller_on_order !== undefined) {
      await upsertPlatformSetting('sms_notify_seller_on_order', body.sms_notify_seller_on_order ? '1' : '0', tx);
    }
  });

  res.json({ success: true, config: await getSmsConfig() });
});

app.post('/api/admin/sms/test', authenticateToken, requireRole('admin'), async (req: AuthedRequest, res) => {
  const { phone, message } = req.body as { phone?: string; message?: string };
  const smsCfg = await getSmsConfig();
  const targetRaw = (phone || '').trim() || smsCfg.sms_admin_phones.split(',')[0]?.trim() || req.user!.phone;
  if (!toEthiopianE164(targetRaw)) {
    res.status(400).json({ error: 'Enter a valid Ethiopian phone number (09..., 07..., or +251...).' });
    return;
  }

  const cleanMsg =
    (message || '').trim() ||
    `iSaw market Test SMS: Admin order alerts are active for ${req.user!.name}.`;

  const log = await dispatchSms({
    phone: targetRaw,
    role: 'test',
    userId: req.user!.id,
    orderId: null,
    eventType: 'admin_test',
    message: cleanMsg,
  });

  res.json({ success: log.status !== 'failed', log });
});

app.post('/api/admin/sms/:id/retry', authenticateToken, requireRole('admin'), async (req, res) => {
  const logId = Number(req.params.id);
  if (!Number.isInteger(logId) || logId <= 0) {
    res.status(400).json({ error: 'Invalid SMS log ID.' });
    return;
  }
  const log = await retrySmsLog(logId);
  if (!log) {
    res.status(404).json({ error: 'SMS log entry not found.' });
    return;
  }
  res.json({ success: log.status !== 'failed', log });
});

app.post('/api/admin/sms/broadcast', authenticateToken, requireRole('admin'), async (req: AuthedRequest, res) => {
  const { recipients, message } = req.body as {
    recipients?: string | string[];
    message?: string;
  };

  const cleanMsg = String(message || '')
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '')
    .trim();

  if (cleanMsg.length < 5) {
    res.status(400).json({ error: 'Enter a message of at least 5 characters to broadcast.' });
    return;
  }
  if (cleanMsg.length > 480) {
    res.status(400).json({ error: 'Broadcast SMS message cannot exceed 480 characters.' });
    return;
  }

  const rawList = Array.isArray(recipients)
    ? recipients.map((r) => String(r))
    : String(recipients || '')
        .split(/[\n,;]+/)
        .map((s) => s.trim())
        .filter(Boolean);

  if (rawList.length === 0) {
    res.status(400).json({ error: 'Enter at least one Ethiopian phone number (09... or 07...).' });
    return;
  }

  const uniqueValidPreview = new Set(
    rawList.map((r) => toEthiopianE164(r)).filter((v): v is string => !!v)
  );
  if (uniqueValidPreview.size === 0) {
    res.status(400).json({
      error: 'No valid Ethiopian phone numbers found. Use 09XXXXXXXX, 07XXXXXXXX, or +2519XXXXXXXX.',
    });
    return;
  }
  if (uniqueValidPreview.size > 200) {
    res.status(400).json({ error: 'Maximum 200 unique recipients per bulk SMS broadcast.' });
    return;
  }

  const result = await sendBulkBroadcastSms({
    rawRecipients: rawList,
    message: cleanMsg,
    adminUserId: req.user!.id,
  });

  res.json({
    success: true,
    total_valid: result.totalValid,
    sent: result.sent,
    logged_only: result.loggedOnly,
    failed: result.failed,
    invalid_phones: result.invalidPhones,
    logs: result.logs,
  });
});

// ============================================================================
// TELEGRAM BOT AUTOMATION & USER LINKING
// ============================================================================

app.get('/api/telegram/me', authenticateToken, async (req: AuthedRequest, res) => {
  const row = (await db.get(
    `SELECT telegram_chat_id, telegram_username FROM users WHERE id = ?`,
    req.user!.id
  )) as { telegram_chat_id: string | null; telegram_username: string | null } | undefined;
  const botUsername = await resolveBotUsername();
  const cfg = await getTelegramConfig();
  res.json({
    linked: Boolean(row?.telegram_chat_id),
    telegram_username: row?.telegram_username || null,
    bot_configured: cfg.bot_configured,
    bot_username: botUsername,
    telegram_enabled: cfg.telegram_enabled,
  });
});

app.post('/api/telegram/link-token', authenticateToken, async (req: AuthedRequest, res) => {
  const linkInfo = await generateTelegramLinkForUser(req.user!.id);
  res.json({ success: true, ...linkInfo });
});

app.post('/api/telegram/unlink', authenticateToken, async (req: AuthedRequest, res) => {
  await db.run(
    `UPDATE users
     SET telegram_chat_id = NULL, telegram_username = NULL, telegram_link_token = NULL, telegram_link_expires_at = NULL
     WHERE id = ?`,
    req.user!.id
  );
  res.json({ success: true });
});

app.get('/api/admin/telegram', authenticateToken, requireRole('admin'), async (_req, res) => {
  await resolveBotUsername();
  const config = await getTelegramConfig();
  const logs = (await db.all(`SELECT * FROM telegram_logs ORDER BY id DESC LIMIT 100`)) as Array<{ status: string }>;
  const linkedUsersCount = (
    (await db.get(
      `SELECT COUNT(*) AS c FROM users WHERE telegram_chat_id IS NOT NULL AND telegram_chat_id != ''`
    )) as { c: number }
  ).c;

  res.json({
    config,
    linked_users_count: linkedUsersCount,
    summary: {
      total: logs.length,
      sent: logs.filter((l) => l.status === 'sent').length,
      logged_only: logs.filter((l) => l.status === 'logged_only').length,
      failed: logs.filter((l) => l.status === 'failed').length,
    },
    logs,
  });
});

app.patch('/api/admin/telegram/settings', authenticateToken, requireRole('admin'), async (req, res) => {
  const body = req.body as {
    telegram_enabled?: boolean;
    telegram_admin_chat_id?: string;
    telegram_notify_admin_orders?: boolean;
    telegram_notify_buyer_updates?: boolean;
    telegram_notify_seller_updates?: boolean;
  };

  if (body.telegram_admin_chat_id !== undefined) {
    const rawIds = String(body.telegram_admin_chat_id || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    for (const id of rawIds) {
      if (!/^-?\d{5,20}$/.test(id)) {
        res.status(400).json({
          error: `Invalid Telegram Chat ID "${id}". Use numeric IDs from @userinfobot or /start.`,
        });
        return;
      }
    }
  }

  await db.transaction(async (tx) => {
    if (body.telegram_enabled !== undefined) {
      await upsertPlatformSetting('telegram_enabled', body.telegram_enabled ? '1' : '0', tx);
    }
    if (body.telegram_admin_chat_id !== undefined) {
      const clean = String(body.telegram_admin_chat_id || '')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
        .join(', ');
      await upsertPlatformSetting('telegram_admin_chat_id', clean, tx);
    }
    if (body.telegram_notify_admin_orders !== undefined) {
      await upsertPlatformSetting('telegram_notify_admin_orders', body.telegram_notify_admin_orders ? '1' : '0', tx);
    }
    if (body.telegram_notify_buyer_updates !== undefined) {
      await upsertPlatformSetting('telegram_notify_buyer_updates', body.telegram_notify_buyer_updates ? '1' : '0', tx);
    }
    if (body.telegram_notify_seller_updates !== undefined) {
      await upsertPlatformSetting('telegram_notify_seller_updates', body.telegram_notify_seller_updates ? '1' : '0', tx);
    }
  });

  res.json({ success: true, config: await getTelegramConfig() });
});

app.post('/api/admin/telegram/test', authenticateToken, requireRole('admin'), async (req: AuthedRequest, res) => {
  const { chat_id, message } = req.body as { chat_id?: string; message?: string };
  const adminRow = (await db.get(`SELECT telegram_chat_id FROM users WHERE id = ?`, req.user!.id)) as
    | { telegram_chat_id: string | null }
    | undefined;
  const tgCfg = await getTelegramConfig();
  const targetChatId =
    (chat_id || '').trim() ||
    adminRow?.telegram_chat_id ||
    tgCfg.telegram_admin_chat_id.split(',')[0]?.trim() ||
    '';

  if (!targetChatId) {
    res.status(400).json({
      error: 'Link your Telegram account or enter a numeric Telegram Chat ID first.',
    });
    return;
  }

  const log = await sendTelegramMessage({
    chatId: targetChatId,
    role: 'test',
    userId: req.user!.id,
    eventType: 'admin_test',
    message:
      (message || '').trim() ||
      `🤖 iSaw market Bot Test: Repetitive order, payment, Escrow, and 6-char handoff alerts are active for ${req.user!.name}.`,
  });

  res.json({ success: log.status !== 'failed', log });
});

app.post('/api/telegram/webhook', async (req, res) => {
  const expectedSecret = crypto
    .createHmac('sha256', AUTH_SECRET)
    .update('telegram-webhook')
    .digest('hex')
    .slice(0, 32);
  const headerSecret = String(req.headers['x-telegram-bot-api-secret-token'] || '');
  if (!headerSecret || headerSecret !== expectedSecret) {
    res.status(403).json({ error: 'Invalid Telegram webhook signature.' });
    return;
  }
  await processTelegramUpdate(req.body, {
    onVerifyOrderPayment: (orderId, adminUser) =>
      executeOrderPaymentVerification(orderId, 'approve', adminUser),
  });
  res.json({ ok: true });
});

// ============================================================================
// ============================================================================
// ANTI-BYPASS GUARD & TRADE ASSURANCE ENFORCEMENT
// ============================================================================

function detectOffPlatformContact(text?: string | null): string | null {
  const value = (text || '').trim();
  if (!value) return null;

  // Ethiopian mobile / landline numbers (supports +251 / 09 / 07 with spaces or dashes)
  if (/(?:\+?251[\s.-]?|0)(?:9|7)(?:[\s.-]?\d){8}/.test(value)) {
    return 'phone number';
  }
  // International phone numbers (+country code + digits)
  if (/\+\d{1,3}[\s.-]?(?:\d[\s.-]?){7,12}/.test(value)) {
    return 'international phone number';
  }
  // Bank account / Telebirr long digit sequences (9–16 digits, e.g. CBE 1000259612474)
  if (/\b\d{9,16}\b/.test(value)) {
    return 'bank or mobile money account number';
  }
  // Email addresses
  if (/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i.test(value)) {
    return 'email address';
  }
  // External chat apps, links, or handles
  if (/\b(?:t\.me|telegram|whatsapp|wa\.me|viber|imo|signal)\b/i.test(value)) {
    return 'external messaging app reference';
  }
  if (/https?:\/\/\S+/i.test(value)) {
    return 'external URL';
  }
  if (/(?:^|\s)@[a-z0-9_]{4,}/i.test(value)) {
    return 'external chat handle';
  }
  return null;
}

async function checkAndBlockBypassAttempt(
  res: express.Response,
  user: NonNullable<AuthedRequest['user']>,
  fields: Array<string | null | undefined>,
  contextLabel: string,
  meta?: { inquiryId?: number | null; rfqId?: number | null }
): Promise<boolean> {
  for (const field of fields) {
    const detected = detectOffPlatformContact(field);
    if (detected) {
      const userShop = await getUserShop(user.id);
      // Store only category metadata — never persist raw phone numbers or account digits
      await db.run(
        `INSERT INTO bypass_reports
           (source, reporter_user_id, reported_user_id, shop_id, inquiry_id, rfq_id, reason, details, status)
         VALUES ('auto_blocked', NULL, ?, ?, ?, ?, ?, ?, 'open')`,
        user.id,
        userShop?.id ?? null,
        meta?.inquiryId ?? null,
        meta?.rfqId ?? null,
        `Auto-blocked ${detected}`,
        `Automatically intercepted on ${contextLabel} (${detected} detected).`
      );
      await notifyAdmins(
        `Off-Platform Contact Blocked`,
        `${user.name} attempted to share a ${detected} on ${contextLabel}. Review in Shop Moderation.`,
        'system',
        'admin'
      );
      void notifyTelegramAdmins(
        'bypass_alert',
        `🛡️ Anti-Bypass Alert: ${user.name} attempted to share a ${detected} on ${contextLabel}.`,
        null
      ).catch(() => {});
      broadcastRealtime('delivery:sync', { kind: 'bypass_alert', userId: user.id });
      res.status(400).json({
        error: `For Trade Assurance protection, sharing a ${detected} is not allowed before checkout. Keep deals and payments inside iSaw market Escrow.`,
        code: 'OFF_PLATFORM_CONTACT_BLOCKED',
      });
      return true;
    }
  }
  return false;
}

// ============================================================================
// ALIBABA-STYLE WHOLESALE RFQ & BUYER-SUPPLIER INQUIRIES
// ============================================================================

app.get('/api/rfqs', authenticateToken, async (req: AuthedRequest, res) => {
  const scope = req.query.scope === 'market' ? 'market' : 'mine';
  if (scope === 'market') {
    const rows = await db.all(
      `SELECT r.id, r.buyer_id, u.name AS buyer_name, r.title, r.category, r.quantity, r.unit_label,
              r.target_unit_price, r.destination_city, r.details, r.status, r.created_at, r.updated_at,
              (SELECT COUNT(*) FROM rfq_quotes q WHERE q.rfq_id = r.id) AS quote_count
       FROM rfqs r
       JOIN users u ON r.buyer_id = u.id
       WHERE r.status IN ('open', 'quoted')
       ORDER BY r.id DESC
       LIMIT 60`
    );
    res.json(rows);
    return;
  }

  const rows = (await db.all(
    `SELECT r.*, u.name AS buyer_name
     FROM rfqs r
     JOIN users u ON r.buyer_id = u.id
     WHERE r.buyer_id = ?
     ORDER BY r.id DESC`,
    req.user!.id
  )) as Array<Record<string, unknown>>;

  const enriched = await Promise.all(
    rows.map(async (r) => {
      const quotes = await db.all(
        `SELECT q.*,
                u.name AS seller_name,
                s.shop_name,
                s.city AS shop_city,
                COALESCE(s.is_verified, 1) AS shop_verified,
                p.name_en AS product_name,
                p.main_image AS product_image
         FROM rfq_quotes q
         JOIN users u ON q.seller_id = u.id
         LEFT JOIN shops s ON s.owner_user_id = q.seller_id
         LEFT JOIN products p ON q.product_id = p.id
         WHERE q.rfq_id = ?
         ORDER BY CASE q.status WHEN 'accepted' THEN 1 WHEN 'pending' THEN 2 ELSE 3 END, q.quoted_unit_price ASC`,
        Number(r.id)
      );
      return {
        ...r,
        quote_count: quotes.length,
        quotes,
      };
    })
  );

  res.json(enriched);
});

app.post('/api/rfqs', authenticateToken, async (req: AuthedRequest, res) => {
  const { title, category, quantity, unit_label, target_unit_price, destination_city, details } = req.body as {
    title?: string;
    category?: string;
    quantity?: number;
    unit_label?: string;
    target_unit_price?: number | null;
    destination_city?: string;
    details?: string;
  };

  const cleanTitle = (title || '').trim();
  const cleanDetails = (details || '').trim();
  const cleanQty = Math.floor(Number(quantity) || 0);
  const parsedTarget =
    target_unit_price !== undefined && target_unit_price !== null && String(target_unit_price).trim() !== ''
      ? Number(target_unit_price)
      : null;

  if (cleanTitle.length < 3) {
    res.status(400).json({ error: 'RFQ title must be at least 3 characters.' });
    return;
  }
  if (!Number.isFinite(cleanQty) || cleanQty < 1) {
    res.status(400).json({ error: 'Quantity must be at least 1.' });
    return;
  }
  if (parsedTarget !== null && (!Number.isFinite(parsedTarget) || parsedTarget <= 0)) {
    res.status(400).json({ error: 'Target unit price must be positive.' });
    return;
  }
  if (cleanDetails.length < 5) {
    res.status(400).json({ error: 'Provide buying specifications or delivery requirements (min 5 chars).' });
    return;
  }

  if (
    await checkAndBlockBypassAttempt(
      res,
      req.user!,
      [cleanTitle, cleanDetails],
      'Buying Request (RFQ)'
    )
  ) {
    return;
  }

  const ins = await db.run(
    `INSERT INTO rfqs (buyer_id, title, category, quantity, unit_label, target_unit_price, destination_city, details, status)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'open')`,
    req.user!.id,
    cleanTitle,
    category?.trim() || 'Electronics',
    cleanQty,
    (unit_label || 'piece').trim().slice(0, 30) || 'piece',
    parsedTarget,
    destination_city?.trim() || 'Addis Ababa',
    cleanDetails
  );
  const rfqId = Number(ins.lastInsertRowid);

  // Notify active verified suppliers & admins (never the requester)
  const suppliers = (await db.all(
    `SELECT DISTINCT owner_user_id FROM shops WHERE status = 'active' AND owner_user_id != ?`,
    req.user!.id
  )) as Array<{ owner_user_id: number }>;
  for (const sup of suppliers) {
    await createNotification(
      sup.owner_user_id,
      `New Buyer RFQ #${rfqId}: ${cleanTitle}`,
      `${cleanQty} ${(unit_label || 'piece').trim()} · Ship to ${destination_city?.trim() || 'Addis Ababa'}. Submit your wholesale quote in Seller Hub.`,
      'order',
      'seller'
    );
  }

  broadcastRealtime('delivery:sync', { kind: 'rfq_created', rfqId });
  void notifyTelegramAdmins(
    'rfq_created',
    `📋 New Wholesale RFQ #${rfqId}: ${cleanTitle}\nQty: ${cleanQty} ${(unit_label || 'piece').trim()} · Ship to ${destination_city?.trim() || 'Addis Ababa'}`,
    null
  ).catch(() => {});
  const created = await db.get(`SELECT * FROM rfqs WHERE id = ?`, rfqId);
  res.json({ success: true, rfq: created });
});

app.post('/api/rfqs/:id/close', authenticateToken, async (req: AuthedRequest, res) => {
  const rfqId = Number(req.params.id);
  const rfq = (await db.get(`SELECT id, buyer_id, status FROM rfqs WHERE id = ?`, rfqId)) as
    | { id: number; buyer_id: number; status: string }
    | undefined;
  if (!rfq) {
    res.status(404).json({ error: 'RFQ not found.' });
    return;
  }
  if (rfq.buyer_id !== req.user!.id && req.user!.role !== 'admin') {
    res.status(403).json({ error: 'Not authorized to close this RFQ.' });
    return;
  }
  await db.run(`UPDATE rfqs SET status = 'closed', updated_at = CURRENT_TIMESTAMP WHERE id = ?`, rfqId);
  broadcastRealtime('delivery:sync', { kind: 'rfq_closed', rfqId });
  res.json({ success: true });
});

app.get('/api/seller/rfqs', authenticateToken, requireSellerAccess, async (req: AuthedRequest, res) => {
  const rows = (await db.all(
    `SELECT r.*, u.name AS buyer_name,
            (SELECT COUNT(*) FROM rfq_quotes q WHERE q.rfq_id = r.id) AS quote_count
     FROM rfqs r
     JOIN users u ON r.buyer_id = u.id
     WHERE r.buyer_id != ?
       AND r.status IN ('open', 'quoted', 'accepted')
     ORDER BY CASE r.status WHEN 'open' THEN 1 WHEN 'quoted' THEN 2 ELSE 3 END, r.id DESC
     LIMIT 60`,
    req.user!.id
  )) as Array<Record<string, unknown>>;

  const enriched = await Promise.all(
    rows.map(async (r) => {
      const myQuote = await db.get(
        `SELECT q.*, p.name_en AS product_name
         FROM rfq_quotes q
         LEFT JOIN products p ON q.product_id = p.id
         WHERE q.rfq_id = ? AND q.seller_id = ?`,
        Number(r.id),
        req.user!.id
      );
      return {
        ...r,
        my_quote: myQuote || null,
      };
    })
  );

  res.json(enriched);
});

app.post('/api/rfqs/:id/quotes', authenticateToken, requireSellerAccess, async (req: AuthedRequest, res) => {
  const rfqId = Number(req.params.id);
  const rfq = (await db.get(`SELECT * FROM rfqs WHERE id = ?`, rfqId)) as
    | { id: number; buyer_id: number; title: string; status: string }
    | undefined;

  if (!rfq) {
    res.status(404).json({ error: 'RFQ not found.' });
    return;
  }
  if (rfq.buyer_id === req.user!.id) {
    res.status(403).json({ error: 'You cannot submit a quote on your own RFQ.' });
    return;
  }
  if (rfq.status === 'closed' || rfq.status === 'accepted') {
    res.status(400).json({ error: `This RFQ is already ${rfq.status} and no longer accepting quotes.` });
    return;
  }

  const { quoted_unit_price, moq, lead_time_days, product_id, note } = req.body as {
    quoted_unit_price?: number;
    moq?: number;
    lead_time_days?: number;
    product_id?: number | null;
    note?: string;
  };

  const price = Number(quoted_unit_price);
  const cleanMoq = Math.floor(Number(moq) || 1);
  const cleanLead = Math.floor(Number(lead_time_days) || 3);

  if (!Number.isFinite(price) || price <= 0) {
    res.status(400).json({ error: 'Enter a valid positive unit price quote (ETB).' });
    return;
  }
  if (!Number.isFinite(cleanMoq) || cleanMoq < 1) {
    res.status(400).json({ error: 'MOQ must be at least 1.' });
    return;
  }
  if (!Number.isFinite(cleanLead) || cleanLead < 1) {
    res.status(400).json({ error: 'Lead time must be at least 1 day.' });
    return;
  }

  if (
    await checkAndBlockBypassAttempt(
      res,
      req.user!,
      [note],
      `RFQ #${rfqId} supplier quote`,
      { rfqId }
    )
  ) {
    return;
  }

  let linkedProductId: number | null = null;
  if (product_id !== undefined && product_id !== null && String(product_id).trim() !== '') {
    const prod = (await db.get(`SELECT id, seller_id FROM products WHERE id = ?`, Number(product_id))) as
      | { id: number; seller_id: number }
      | undefined;
    if (!prod || (prod.seller_id !== req.user!.id && req.user!.role !== 'admin')) {
      res.status(400).json({ error: 'Linked catalog product must belong to your shop.' });
      return;
    }
    linkedProductId = prod.id;
  }

  const shop = await getUserShop(req.user!.id);
  const existingQuote = (await db.get(
    `SELECT id, status FROM rfq_quotes WHERE rfq_id = ? AND seller_id = ?`,
    rfqId,
    req.user!.id
  )) as { id: number; status: string } | undefined;

  let quoteId: number;
  if (existingQuote) {
    if (existingQuote.status !== 'pending') {
      res.status(400).json({ error: `Your quote is already ${existingQuote.status}.` });
      return;
    }
    await db.run(
      `UPDATE rfq_quotes
       SET product_id = ?, quoted_unit_price = ?, moq = ?, lead_time_days = ?, note = ?
       WHERE id = ?`,
      linkedProductId,
      price,
      cleanMoq,
      cleanLead,
      note?.trim() || null,
      existingQuote.id
    );
    quoteId = existingQuote.id;
  } else {
    const ins = await db.run(
      `INSERT INTO rfq_quotes (rfq_id, seller_id, shop_id, product_id, quoted_unit_price, moq, lead_time_days, note, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'pending')`,
      rfqId,
      req.user!.id,
      shop ? shop.id : null,
      linkedProductId,
      price,
      cleanMoq,
      cleanLead,
      note?.trim() || null
    );
    quoteId = Number(ins.lastInsertRowid);
  }

  await db.run(
    `UPDATE rfqs SET status = CASE WHEN status = 'open' THEN 'quoted' ELSE status END, updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
    rfqId
  );

  await createNotification(
    rfq.buyer_id,
    `New Supplier Quote for RFQ #${rfqId}`,
    `${shop?.shop_name || req.user!.name} quoted ${price.toLocaleString()} ETB/unit (MOQ ${cleanMoq}) for "${rfq.title}".`,
    'order',
    'store'
  );

  broadcastRealtime('delivery:sync', { kind: 'rfq_quoted', rfqId, quoteId });
  const savedQuote = await db.get(`SELECT * FROM rfq_quotes WHERE id = ?`, quoteId);
  res.json({ success: true, quote: savedQuote });
});

app.post('/api/rfqs/:id/quotes/:quoteId/accept', authenticateToken, async (req: AuthedRequest, res) => {
  const rfqId = Number(req.params.id);
  const quoteId = Number(req.params.quoteId);

  const rfq = (await db.get(`SELECT * FROM rfqs WHERE id = ?`, rfqId)) as
    | { id: number; buyer_id: number; title: string; status: string }
    | undefined;
  if (!rfq) {
    res.status(404).json({ error: 'RFQ not found.' });
    return;
  }
  if (rfq.buyer_id !== req.user!.id && req.user!.role !== 'admin') {
    res.status(403).json({ error: 'Only the RFQ buyer can accept a quote.' });
    return;
  }
  if (rfq.status === 'closed') {
    res.status(400).json({ error: 'Cannot accept a quote on a closed RFQ.' });
    return;
  }

  const quote = (await db.get(
    `SELECT * FROM rfq_quotes WHERE id = ? AND rfq_id = ?`,
    quoteId,
    rfqId
  )) as
    | {
        id: number;
        rfq_id: number;
        seller_id: number;
        shop_id: number | null;
        product_id: number | null;
        quoted_unit_price: number;
        moq: number;
        lead_time_days: number;
        status: string;
      }
    | undefined;

  if (!quote) {
    res.status(404).json({ error: 'Supplier quote not found.' });
    return;
  }
  if (quote.status === 'rejected') {
    res.status(400).json({ error: 'This quote was already rejected.' });
    return;
  }

  try {
    await db.transaction(async (tx) => {
      await tx.run(`UPDATE rfq_quotes SET status = 'accepted' WHERE id = ?`, quoteId);
      await tx.run(
        `UPDATE rfq_quotes SET status = 'rejected' WHERE rfq_id = ? AND id != ? AND status = 'pending'`,
        rfqId,
        quoteId
      );
      await tx.run(`UPDATE rfqs SET status = 'accepted', updated_at = CURRENT_TIMESTAMP WHERE id = ?`, rfqId);

      await createNotification(
        quote.seller_id,
        `Quote Accepted for RFQ #${rfqId}!`,
        `${req.user!.name} accepted your wholesale quote (${quote.quoted_unit_price.toLocaleString()} ETB/unit) for "${rfq.title}".`,
        'order',
        'seller',
        tx
      );
    });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
    return;
  }

  broadcastRealtime('delivery:sync', { kind: 'rfq_accepted', rfqId, quoteId });
  res.json({
    success: true,
    can_add_to_cart: Boolean(quote.product_id),
    product_id: quote.product_id,
    moq: quote.moq,
    quoted_unit_price: quote.quoted_unit_price,
    quote_id: quote.id,
  });
});

app.get('/api/inquiries', authenticateToken, async (req: AuthedRequest, res) => {
  const showAll = req.query.scope === 'all' && req.user!.role === 'admin';
  const threads = (await db.all(
    `SELECT si.*,
            u_buyer.name AS buyer_name,
            u_seller.name AS seller_name,
            s.shop_name,
            s.city AS shop_city,
            COALESCE(s.is_verified, 1) AS shop_verified,
            p.name_en AS product_name,
            p.main_image AS product_image
     FROM supplier_inquiries si
     JOIN users u_buyer ON si.buyer_id = u_buyer.id
     JOIN users u_seller ON si.seller_id = u_seller.id
     LEFT JOIN shops s ON s.owner_user_id = si.seller_id
     LEFT JOIN products p ON si.product_id = p.id
     ${showAll ? '' : 'WHERE si.buyer_id = ? OR si.seller_id = ?'}
     ORDER BY si.updated_at DESC, si.id DESC`,
    ...(showAll ? [] : [req.user!.id, req.user!.id])
  )) as Array<Record<string, unknown>>;

  const enriched = await Promise.all(
    threads.map(async (t) => ({
      ...t,
      messages: await db.all(
        `SELECT im.*, u.name AS sender_name, u.role AS sender_role
         FROM inquiry_messages im
         JOIN users u ON im.sender_id = u.id
         WHERE im.inquiry_id = ?
         ORDER BY im.id ASC`,
        Number(t.id)
      ),
    }))
  );

  res.json(enriched);
});

app.post('/api/inquiries', authenticateToken, async (req: AuthedRequest, res) => {
  const { seller_id, product_id, rfq_id, subject, message } = req.body as {
    seller_id?: number;
    product_id?: number | null;
    rfq_id?: number | null;
    subject?: string;
    message?: string;
  };

  const targetSellerId = Number(seller_id);
  if (!Number.isInteger(targetSellerId) || targetSellerId <= 0) {
    res.status(400).json({ error: 'Valid supplier account ID is required.' });
    return;
  }
  if (targetSellerId === req.user!.id) {
    res.status(400).json({ error: 'You cannot send an inquiry to your own storefront.' });
    return;
  }
  const cleanMsg = (message || '').trim();
  if (cleanMsg.length < 2) {
    res.status(400).json({ error: 'Message must be at least 2 characters.' });
    return;
  }

  const sellerUser = (await db.get(`SELECT id, name FROM users WHERE id = ?`, targetSellerId)) as
    | { id: number; name: string }
    | undefined;
  if (!sellerUser) {
    res.status(404).json({ error: 'Supplier not found.' });
    return;
  }

  if (
    await checkAndBlockBypassAttempt(
      res,
      req.user!,
      [subject, cleanMsg],
      'New Supplier Inquiry',
      { rfqId: rfq_id ? Number(rfq_id) : null }
    )
  ) {
    return;
  }

  const cleanProdId = product_id ? Number(product_id) : null;
  const cleanRfqId = rfq_id ? Number(rfq_id) : null;

  const existing = (await db.get(
    `SELECT id FROM supplier_inquiries
     WHERE buyer_id = ? AND seller_id = ? AND status = 'open'
       AND ((product_id IS NULL AND ? IS NULL) OR product_id = ?)
     ORDER BY id DESC LIMIT 1`,
    req.user!.id,
    targetSellerId,
    cleanProdId,
    cleanProdId
  )) as { id: number } | undefined;

  let inquiryId: number;
  if (existing) {
    inquiryId = existing.id;
    await db.run(`UPDATE supplier_inquiries SET updated_at = CURRENT_TIMESTAMP WHERE id = ?`, inquiryId);
  } else {
    let defaultSubject = subject?.trim() || 'Wholesale Product Inquiry';
    if (!subject?.trim() && cleanProdId) {
      const prod = (await db.get(`SELECT name_en FROM products WHERE id = ?`, cleanProdId)) as
        | { name_en: string }
        | undefined;
      if (prod) defaultSubject = `Inquiry: ${prod.name_en}`;
    }
    const ins = await db.run(
      `INSERT INTO supplier_inquiries (buyer_id, seller_id, product_id, rfq_id, subject, status)
       VALUES (?, ?, ?, ?, ?, 'open')`,
      req.user!.id,
      targetSellerId,
      cleanProdId,
      cleanRfqId,
      defaultSubject
    );
    inquiryId = Number(ins.lastInsertRowid);
  }

  await db.run(
    `INSERT INTO inquiry_messages (inquiry_id, sender_id, message) VALUES (?, ?, ?)`,
    inquiryId,
    req.user!.id,
    cleanMsg
  );

  await createNotification(
    targetSellerId,
    `New Buyer Inquiry from ${req.user!.name}`,
    cleanMsg.slice(0, 120),
    'order',
    'seller'
  );
  void notifyTelegramUser(
    targetSellerId,
    'new_inquiry',
    `💬 New Buyer Inquiry from ${req.user!.name}:\n"${cleanMsg.slice(0, 200)}"\nReply in Seller Hub → Inquiries.`,
    null
  ).catch(() => {});
  broadcastRealtime('delivery:sync', { kind: 'inquiry_message', inquiryId });

  const thread = (await db.get(
    `SELECT si.*, u_buyer.name AS buyer_name, u_seller.name AS seller_name, s.shop_name, s.city AS shop_city,
            COALESCE(s.is_verified, 1) AS shop_verified, p.name_en AS product_name, p.main_image AS product_image
     FROM supplier_inquiries si
     JOIN users u_buyer ON si.buyer_id = u_buyer.id
     JOIN users u_seller ON si.seller_id = u_seller.id
     LEFT JOIN shops s ON s.owner_user_id = si.seller_id
     LEFT JOIN products p ON si.product_id = p.id
     WHERE si.id = ?`,
    inquiryId
  )) as Record<string, unknown>;
  const messages = await db.all(
    `SELECT im.*, u.name AS sender_name, u.role AS sender_role
     FROM inquiry_messages im
     JOIN users u ON im.sender_id = u.id
     WHERE im.inquiry_id = ?
     ORDER BY im.id ASC`,
    inquiryId
  );

  res.json({ success: true, inquiry: { ...thread, messages } });
});

app.post('/api/inquiries/:id/messages', authenticateToken, async (req: AuthedRequest, res) => {
  const inquiryId = Number(req.params.id);
  const { message } = req.body as { message?: string };
  const cleanMsg = (message || '').trim();
  if (cleanMsg.length < 1) {
    res.status(400).json({ error: 'Message cannot be empty.' });
    return;
  }

  const thread = (await db.get(
    `SELECT id, buyer_id, seller_id, subject FROM supplier_inquiries WHERE id = ?`,
    inquiryId
  )) as { id: number; buyer_id: number; seller_id: number; subject: string } | undefined;

  if (!thread) {
    res.status(404).json({ error: 'Inquiry thread not found.' });
    return;
  }
  if (thread.buyer_id !== req.user!.id && thread.seller_id !== req.user!.id && req.user!.role !== 'admin') {
    res.status(403).json({ error: 'You are not a participant in this inquiry.' });
    return;
  }

  if (
    await checkAndBlockBypassAttempt(
      res,
      req.user!,
      [cleanMsg],
      `Inquiry #${inquiryId} message`,
      { inquiryId }
    )
  ) {
    return;
  }

  const ins = await db.run(
    `INSERT INTO inquiry_messages (inquiry_id, sender_id, message) VALUES (?, ?, ?)`,
    inquiryId,
    req.user!.id,
    cleanMsg
  );
  await db.run(`UPDATE supplier_inquiries SET updated_at = CURRENT_TIMESTAMP WHERE id = ?`, inquiryId);

  const recipientId = req.user!.id === thread.buyer_id ? thread.seller_id : thread.buyer_id;
  await createNotification(
    recipientId,
    `Reply on "${thread.subject}"`,
    `${req.user!.name}: ${cleanMsg.slice(0, 120)}`,
    'order',
    recipientId === thread.seller_id ? 'seller' : 'store'
  );
  broadcastRealtime('delivery:sync', { kind: 'inquiry_message', inquiryId });

  const saved = await db.get(
    `SELECT im.*, u.name AS sender_name, u.role AS sender_role
     FROM inquiry_messages im
     JOIN users u ON im.sender_id = u.id
     WHERE im.id = ?`,
    Number(ins.lastInsertRowid)
  );
  res.json({ success: true, message: saved });
});

// ============================================================================
// OFF-PLATFORM BYPASS REPORTING & ADMIN MODERATION QUEUE
// ============================================================================

app.post('/api/moderation/report-bypass', authenticateToken, async (req: AuthedRequest, res) => {
  const { inquiry_id, rfq_id, reported_user_id, reason, details } = req.body as {
    inquiry_id?: number | null;
    rfq_id?: number | null;
    reported_user_id?: number | null;
    reason?: string;
    details?: string;
  };

  const cleanReason = (reason || '').trim();
  const cleanDetails = (details || '').trim();
  if (cleanReason.length < 4) {
    res.status(400).json({ error: 'Please select or enter a report reason (at least 4 characters).' });
    return;
  }

  const parsedInquiryId = inquiry_id ? Number(inquiry_id) : null;
  const parsedRfqId = rfq_id ? Number(rfq_id) : null;
  let targetUserId = reported_user_id ? Number(reported_user_id) : null;

  if (parsedInquiryId) {
    const thread = (await db.get(
      `SELECT id, buyer_id, seller_id FROM supplier_inquiries WHERE id = ?`,
      parsedInquiryId
    )) as { id: number; buyer_id: number; seller_id: number } | undefined;
    if (!thread) {
      res.status(404).json({ error: 'Inquiry thread not found.' });
      return;
    }
    if (
      thread.buyer_id !== req.user!.id &&
      thread.seller_id !== req.user!.id &&
      req.user!.role !== 'admin'
    ) {
      res.status(403).json({ error: 'You are not a participant in this conversation.' });
      return;
    }
    if (!targetUserId) {
      targetUserId = req.user!.id === thread.buyer_id ? thread.seller_id : thread.buyer_id;
    } else if (targetUserId !== thread.buyer_id && targetUserId !== thread.seller_id) {
      res.status(403).json({ error: 'Reported user does not belong to this inquiry.' });
      return;
    }
  } else if (parsedRfqId) {
    const rfq = (await db.get(`SELECT id, buyer_id FROM rfqs WHERE id = ?`, parsedRfqId)) as
      | { id: number; buyer_id: number }
      | undefined;
    if (!rfq) {
      res.status(404).json({ error: 'RFQ not found.' });
      return;
    }
    if (req.user!.id === rfq.buyer_id) {
      if (!targetUserId) {
        res.status(400).json({ error: 'Specify which supplier quote is being reported.' });
        return;
      }
      const hasQuote = await db.get(
        `SELECT id FROM rfq_quotes WHERE rfq_id = ? AND seller_id = ?`,
        parsedRfqId,
        targetUserId
      );
      if (!hasQuote) {
        res.status(403).json({ error: 'Reported supplier did not quote on this RFQ.' });
        return;
      }
    } else {
      const sellerQuoted = await db.get(
        `SELECT id FROM rfq_quotes WHERE rfq_id = ? AND seller_id = ?`,
        parsedRfqId,
        req.user!.id
      );
      if (!sellerQuoted && req.user!.role !== 'admin') {
        res.status(403).json({ error: 'You are not a participant in this RFQ.' });
        return;
      }
      targetUserId = rfq.buyer_id;
    }
  } else {
    res.status(400).json({ error: 'Provide an inquiry_id or rfq_id to report.' });
    return;
  }

  if (!targetUserId || targetUserId === req.user!.id) {
    res.status(400).json({ error: 'Invalid reported account.' });
    return;
  }

  const targetShop = await getUserShop(targetUserId);
  const ins = await db.run(
    `INSERT INTO bypass_reports
       (source, reporter_user_id, reported_user_id, shop_id, inquiry_id, rfq_id, reason, details, status)
     VALUES ('user_report', ?, ?, ?, ?, ?, ?, ?, 'open')`,
    req.user!.id,
    targetUserId,
    targetShop?.id ?? null,
    parsedInquiryId,
    parsedRfqId,
    cleanReason.slice(0, 140),
    cleanDetails ? cleanDetails.slice(0, 600) : null
  );

  const reportId = Number(ins.lastInsertRowid);
  await notifyAdmins(
    `Off-Platform Deal Reported (#${reportId})`,
    `${req.user!.name} reported ${targetShop?.shop_name || 'an account'} for "${cleanReason}". Review in Shop Moderation.`,
    'system',
    'admin'
  );
  void notifyTelegramAdmins(
    'bypass_report',
    `🚨 Off-Platform Report #${reportId}\nReporter: ${req.user!.name}\nAccount: ${targetShop?.shop_name || 'Account #' + targetUserId}\nReason: ${cleanReason}`,
    null
  ).catch(() => {});
  broadcastRealtime('delivery:sync', { kind: 'bypass_report', reportId });
  res.json({ success: true, report_id: reportId });
});

app.get('/api/admin/bypass-reports', authenticateToken, requireRole('admin'), async (_req, res) => {
  const reports = (await db.all(
    `SELECT br.*,
            u_rep.name AS reporter_name,
            u_rep.role AS reporter_role,
            u_tgt.name AS reported_name,
            u_tgt.phone AS reported_phone,
            u_tgt.role AS reported_role,
            s.shop_name,
            s.status AS shop_status,
            u_res.name AS resolver_name
     FROM bypass_reports br
     LEFT JOIN users u_rep ON br.reporter_user_id = u_rep.id
     LEFT JOIN users u_tgt ON br.reported_user_id = u_tgt.id
     LEFT JOIN shops s ON br.shop_id = s.id
     LEFT JOIN users u_res ON br.resolved_by = u_res.id
     ORDER BY CASE br.status WHEN 'open' THEN 0 ELSE 1 END, br.id DESC
     LIMIT 100`
  )) as Array<Record<string, unknown>>;

  const summary = {
    total: reports.length,
    open: reports.filter((r) => r.status === 'open').length,
    auto_blocked: reports.filter((r) => r.source === 'auto_blocked').length,
    user_reports: reports.filter((r) => r.source === 'user_report').length,
  };

  res.json({ summary, reports });
});

app.post('/api/admin/bypass-reports/:id/resolve', authenticateToken, requireRole('admin'), async (req: AuthedRequest, res) => {
  const reportId = Number(req.params.id);
  if (!Number.isInteger(reportId) || reportId <= 0) {
    res.status(400).json({ error: 'Invalid report ID.' });
    return;
  }
  const { action, admin_note } = req.body as {
    action?: 'resolve' | 'dismiss';
    admin_note?: string;
  };
  const nextStatus = action === 'dismiss' ? 'dismissed' : 'resolved';

  const existing = await db.get(`SELECT id FROM bypass_reports WHERE id = ?`, reportId);
  if (!existing) {
    res.status(404).json({ error: 'Bypass report not found.' });
    return;
  }

  await db.run(
    `UPDATE bypass_reports
     SET status = ?,
         admin_note = ?,
         resolved_by = ?,
         resolved_at = CURRENT_TIMESTAMP
     WHERE id = ?`,
    nextStatus,
    admin_note?.trim() || null,
    req.user!.id,
    reportId
  );

  broadcastRealtime('delivery:sync', { kind: 'bypass_resolved', reportId });
  res.json({ success: true, status: nextStatus });
});

// ============================================================================
// ISAW MARKET SERVICES HUB — REQUEST INTAKE
// ============================================================================

app.post('/api/service-requests', serviceDocUpload.array('files', 5), async (req, res) => {
  const {
    service_id,
    service_name,
    service_category,
    full_name,
    phone,
    preferred_mode,
    sending_method,
    receiving_method,
    details,
  } = (req.body || {}) as {
    service_id?: string;
    service_name?: string;
    service_category?: string;
    full_name?: string;
    phone?: string;
    preferred_mode?: string;
    sending_method?: string;
    receiving_method?: string;
    details?: string;
  };

  const cleanName = full_name?.trim() || '';
  const cleanPhone = phone?.trim() || '';
  const cleanService = service_name?.trim() || '';
  const cleanCategory = service_category?.trim() || 'General';
  const cleanServiceId = service_id?.trim() || 'custom-service';
  const safeMode =
    preferred_mode === 'In-Person Visit'
      ? 'In-Person Visit'
      : 'Online via Telegram/WhatsApp';
  const cleanSendingMethod =
    sending_method?.trim() || 'Share via Telegram / WhatsApp / Email';
  const cleanReceivingMethod =
    receiving_method?.trim() || 'Status Update via Phone / Telegram / WhatsApp';

  if (cleanName.length < 2) {
    res.status(400).json({ error: 'Please enter your full name.' });
    return;
  }

  const digits = cleanPhone.replace(/[^\d+]/g, '');
  if (!/^(\+?251|0)?(9|7)\d{8}$/.test(digits) && digits.length < 9) {
    res.status(400).json({ error: 'Please enter a valid Ethiopian phone number (+251 9... or 09...).' });
    return;
  }

  if (!cleanService) {
    res.status(400).json({ error: 'Service selection is required.' });
    return;
  }

  let userId: number | null = null;
  const authHeader = req.headers.authorization;
  const token = authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : null;
  if (token) {
    const decoded = verifyToken(token);
    if (decoded) userId = decoded.id;
  }

  const uploadedFiles = Array.isArray(req.files)
    ? (req.files as Express.Multer.File[]).map((f) => ({
        original_name: f.originalname,
        stored_name: f.filename,
        size: f.size,
      }))
    : [];

  const refCode = `SRV-${Math.floor(100000 + Math.random() * 900000)}`;
  const info = await db.run(
    `INSERT INTO service_requests
     (reference_code, user_id, service_id, service_name, service_category, full_name, phone, preferred_mode, sending_method, receiving_method, attachments_json, details)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    refCode,
    userId,
    cleanServiceId,
    cleanService,
    cleanCategory,
    cleanName,
    cleanPhone,
    safeMode,
    cleanSendingMethod,
    cleanReceivingMethod,
    uploadedFiles.length > 0 ? JSON.stringify(uploadedFiles) : null,
    details?.trim() || null
  );

  const createdId = Number(info.lastInsertRowid);
  await notifyAdmins(
    `New Service Request (${refCode})`,
    `${cleanName} (${cleanPhone}) requested "${cleanService}" via ${safeMode}. Send: ${cleanSendingMethod}. Receive: ${cleanReceivingMethod}.`,
    'system',
    'admin'
  );
  notifyTelegramAdmins(
    'service_request',
    `New ISAW Service Request ${refCode}\nService: ${cleanService}\nClient: ${cleanName} (${cleanPhone})\nMode: ${safeMode}\nSend via: ${cleanSendingMethod}\nReceive via: ${cleanReceivingMethod}${
      uploadedFiles.length > 0 ? `\nFiles attached: ${uploadedFiles.map((f) => f.original_name).join(', ')}` : ''
    }${details?.trim() ? `\nDetails: ${details.trim()}` : ''}`
  ).catch(() => {});

  res.status(201).json({
    id: createdId,
    reference_code: refCode,
    service_name: cleanService,
    service_category: cleanCategory,
    full_name: cleanName,
    phone: cleanPhone,
    preferred_mode: safeMode,
    sending_method: cleanSendingMethod,
    receiving_method: cleanReceivingMethod,
    attached_files: uploadedFiles.map((f) => f.original_name),
    status: 'pending',
  });
});

app.get('/api/admin/service-requests', authenticateToken, requireRole('admin'), async (_req, res) => {
  const rows = await db.all(`SELECT * FROM service_requests ORDER BY id DESC LIMIT 100`);
  res.json(rows);
});

// ============================================================================
// ምሳ በ 150 (MISA BE 150) — TEAM LUNCH, 100M RADIUS, ISAW WALLET CARD & EQUB
// ============================================================================

const MISA_150_MENU = [
  {
    id: 'beyaynetu',
    name_en: 'Beyeayinet',
    name_am: 'በያይነቱ',
    description: 'Traditional teff injera topped with misir wot, kik alicha, gomen, key sir, and shiro.',
    price_etb: 150,
    tag: 'Fasting / Vegan',
    image_key: 'beyaynetu',
  },
  {
    id: 'shiro',
    name_en: 'Shiro',
    name_am: 'ሽሮ',
    description: 'Classic spiced roasted chickpea shiro wot served hot with fresh teff injera.',
    price_etb: 150,
    tag: 'Classic Lunch',
    image_key: 'shiro',
  },
  {
    id: 'tegabino',
    name_en: 'Tegabino',
    name_am: 'ተጋቢኖ',
    description: 'Bubbling clay-pot tegabino shiro topped with spiced oil or kibbeh, mitmita, and rolled injera.',
    price_etb: 150,
    tag: 'Hot Clay Pot',
    image_key: 'shiro',
  },
  {
    id: 'pasta_besigo',
    name_en: 'Pasta Besigo',
    name_am: 'ፓስታ በስጎ',
    description: 'Spaghetti or macaroni simmered in savory Ethiopian-style spiced meat (sigo) tomato sauce.',
    price_etb: 150,
    tag: 'Meat Sauce',
    image_key: 'mesob',
  },
  {
    id: 'pasta_beatikilit',
    name_en: 'Pasta Be Atikilit',
    name_am: 'ፓስታ በአትክልት',
    description: 'Pasta tossed with sautéed carrots, cabbage, potatoes, garlic, and tomato sauce.',
    price_etb: 150,
    tag: 'Veggie Pasta',
    image_key: 'beyaynetu',
  },
  {
    id: 'atikilit',
    name_en: 'Atikilit',
    name_am: 'አትክልት',
    description: 'Warm turmeric-spiced mixed vegetables (potato, carrot, cabbage, green chili) over injera.',
    price_etb: 150,
    tag: 'Mixed Veggies',
    image_key: 'beyaynetu',
  },
] as const;

function calcHaversineMeters(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 10) / 10;
}

function buildWalletCardMetrics(paidDays: number, usedDays: number, planDays: number) {
  const safePlan = Math.max(1, Number(planDays) || 5);
  const remaining = Math.max(0, Number(paidDays || 0) - Number(usedDays || 0));
  const clampedForRatio = Math.min(safePlan, remaining);
  const greenPercent = remaining <= 0 ? 0 : Math.min(100, Math.round((clampedForRatio / safePlan) * 100));
  const redPercent = 100 - greenPercent;
  const cardState: 'green_full' | 'green_partial' | 'red_empty' =
    remaining <= 0 ? 'red_empty' : greenPercent >= 100 ? 'green_full' : 'green_partial';
  return {
    remaining_days: remaining,
    remaining_etb: remaining * 150,
    green_percent: greenPercent,
    red_percent: redPercent,
    card_state: cardState,
  };
}

async function hydrateMisaTeam(teamId: number) {
  const team = await db.get<{
    id: number;
    team_code: string;
    team_name: string;
    creator_user_id: number;
    creator_name: string;
    location_name: string;
    base_lat: number;
    base_lng: number;
    service_mode: 'mesob' | 'separate';
    payment_mode: 'single_payer' | 'equb';
    plan_days: number;
    paid_days: number;
    used_days: number;
    streak_days: number;
    free_meals_unlocked: number;
    free_meals_claimed: number;
    equb_round: number;
    created_at: string;
  }>(`SELECT * FROM misa_teams WHERE id = ?`, teamId);
  if (!team) return null;

  const membersRaw = await db.all<{
    id: number;
    team_id: number;
    slot_number: number;
    user_id: number | null;
    member_name: string;
    phone: string | null;
    wallet_card_code: string;
    lat: number;
    lng: number;
    distance_meters: number;
    preferred_food_id: string;
    paid_days: number;
    used_days: number;
    equb_contributions: number;
    is_creator: number;
    created_at: string;
  }>(`SELECT * FROM misa_team_members WHERE team_id = ? ORDER BY slot_number ASC`, teamId);

  const members = membersRaw.map((m) => ({
    ...m,
    ...buildWalletCardMetrics(m.paid_days, m.used_days, team.plan_days),
  }));

  const teamRemainingMin =
    members.length > 0
      ? Math.min(...members.map((m) => m.remaining_days))
      : Math.max(0, team.paid_days - team.used_days);
  const teamEffectivePaid = team.used_days + teamRemainingMin;
  const teamCard = buildWalletCardMetrics(teamEffectivePaid, team.used_days, team.plan_days);

  const transactions = await db.all(
    `SELECT * FROM misa_wallet_transactions WHERE team_id = ? ORDER BY id DESC LIMIT 15`,
    teamId
  );
  const ordersRaw = await db.all<{
    id: number;
    team_id: number;
    order_code: string;
    day_number: number;
    service_mode: 'mesob' | 'separate';
    items_json: string;
    member_count: number;
    total_etb: number;
    is_free_reward: number;
    delivery_to_name: string;
    delivery_location: string;
    status: string;
    created_at: string;
  }>(`SELECT * FROM misa_orders WHERE team_id = ? ORDER BY id DESC LIMIT 15`, teamId);

  const orders = ordersRaw.map((o) => {
    let items: unknown[] = [];
    try {
      items = JSON.parse(o.items_json);
    } catch {
      items = [];
    }
    return { ...o, items };
  });

  const availableRewards = Math.max(0, team.free_meals_unlocked - team.free_meals_claimed);
  return {
    ...team,
    wallet_card: {
      ...teamCard,
      total_team_remaining_etb: teamRemainingMin * Math.max(1, members.length) * 150,
    },
    available_free_meals: availableRewards,
    members,
    transactions,
    orders,
  };
}

app.get('/api/misa/foods', (_req, res) => {
  res.json(MISA_150_MENU);
});

app.get('/api/misa/teams', authenticateToken, async (req: AuthedRequest, res) => {
  const rows = await db.all<{ id: number }>(
    `SELECT DISTINCT t.id
     FROM misa_teams t
     LEFT JOIN misa_team_members m ON m.team_id = t.id
     WHERE t.creator_user_id = ? OR m.user_id = ?
     ORDER BY t.id DESC`,
    req.user!.id,
    req.user!.id
  );
  const hydrated = [];
  for (const r of rows) {
    const t = await hydrateMisaTeam(r.id);
    if (t) hydrated.push(t);
  }
  res.json(hydrated);
});

app.get('/api/misa/teams/lookup/:code', authenticateToken, async (req, res) => {
  const code = String(req.params.code || '').trim().toUpperCase();
  if (!code) {
    res.status(400).json({ error: 'Enter a team invite code (e.g. MISA-4821).' });
    return;
  }
  const team = await db.get<{
    id: number;
    team_code: string;
    team_name: string;
    creator_name: string;
    location_name: string;
    base_lat: number;
    base_lng: number;
    service_mode: string;
    payment_mode: string;
    plan_days: number;
  }>(`SELECT id, team_code, team_name, creator_name, location_name, base_lat, base_lng, service_mode, payment_mode, plan_days FROM misa_teams WHERE UPPER(team_code) = ?`, code);
  if (!team) {
    res.status(404).json({ error: `No ምሳ በ 150 team found for code "${code}".` });
    return;
  }
  const cntRow = await db.get<{ cnt: number }>(
    `SELECT COUNT(*) AS cnt FROM misa_team_members WHERE team_id = ?`,
    team.id
  );
  res.json({ ...team, member_count: Number(cntRow?.cnt || 0), max_members: 5 });
});

app.post('/api/misa/teams', authenticateToken, async (req: AuthedRequest, res) => {
  const {
    subcity,
    creator_name,
    creator_phone,
    specific_place,
    team_name,
    location_name,
    service_mode,
    payment_mode,
    plan_days,
    creator_preferred_food_id,
    initial_members,
  } = req.body as {
    subcity?: string;
    creator_name?: string;
    creator_phone?: string;
    specific_place?: string;
    team_name?: string;
    location_name?: string;
    service_mode?: string;
    payment_mode?: string;
    plan_days?: number;
    creator_preferred_food_id?: string;
    initial_members?: Array<{
      name?: string;
      phone?: string;
      preferred_food_id?: string;
    }>;
  };

  const resolvedSubcity = subcity?.trim() || 'Bole';
  const resolvedPlace = (specific_place || location_name || '').trim();
  const resolvedCreatorName = (creator_name || req.user!.name || '').trim();
  const fallbackUserPhone =
    req.user!.phone && !req.user!.phone.startsWith('google:') && !req.user!.phone.startsWith('firebase:')
      ? req.user!.phone
      : '';
  const resolvedPhone = (creator_phone || fallbackUserPhone).trim();

  if (resolvedCreatorName.length < 2) {
    res.status(400).json({ error: 'Creator name is required.' });
    return;
  }
  if (resolvedPhone.length < 7) {
    res.status(400).json({ error: 'Valid phone number is required.' });
    return;
  }
  if (resolvedPlace.length < 2) {
    res.status(400).json({ error: 'Specific place (building, road, office) is required.' });
    return;
  }

  const combinedLocation = `${resolvedPlace} (${resolvedSubcity})`;
  const resolvedTeamName = team_name?.trim() || `${resolvedPlace} Team`;
  const lat = 9.0054;
  const lng = 38.7636;

  const safeService: 'mesob' | 'separate' = service_mode === 'separate' ? 'separate' : 'mesob';
  const safePayment: 'single_payer' | 'equb' = payment_mode === 'equb' ? 'equb' : 'single_payer';
  const safePlanDays = Math.min(14, Math.max(1, Math.round(Number(plan_days) || 5)));
  const validFoodIds = new Set<string>(MISA_150_MENU.map((f) => f.id));
  const creatorFood =
    creator_preferred_food_id && validFoodIds.has(creator_preferred_food_id)
      ? creator_preferred_food_id
      : 'beyaynetu';

  const extras = Array.isArray(initial_members)
    ? initial_members.filter((m) => m?.name && m.name.trim().length >= 2).slice(0, 4)
    : [];

  const teamSuffix = String(Math.floor(1000 + Math.random() * 9000));
  const teamCode = `MISA-${teamSuffix}`;

  const createdTeamId = await db.transaction(async (tx) => {
    const tRes = await tx.run(
      `INSERT INTO misa_teams
       (team_code, team_name, creator_user_id, creator_name, location_name, base_lat, base_lng, service_mode, payment_mode, plan_days)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      teamCode,
      resolvedTeamName,
      req.user!.id,
      resolvedCreatorName,
      combinedLocation,
      lat,
      lng,
      safeService,
      safePayment,
      safePlanDays
    );
    const tId = Number(tRes.lastInsertRowid);

    await tx.run(
      `INSERT INTO misa_team_members
       (team_id, slot_number, user_id, member_name, phone, wallet_card_code, lat, lng, distance_meters, preferred_food_id, is_creator)
       VALUES (?, 1, ?, ?, ?, ?, ?, ?, 0, ?, 1)`,
      tId,
      req.user!.id,
      resolvedCreatorName,
      resolvedPhone || null,
      `ISAW-WC-${teamSuffix}-1`,
      lat,
      lng,
      creatorFood
    );

    let slot = 2;
    for (const m of extras) {
      const foodId = m.preferred_food_id && validFoodIds.has(m.preferred_food_id) ? m.preferred_food_id : 'shiro';
      await tx.run(
        `INSERT INTO misa_team_members
         (team_id, slot_number, user_id, member_name, phone, wallet_card_code, lat, lng, distance_meters, preferred_food_id, is_creator)
         VALUES (?, ?, NULL, ?, ?, ?, ?, ?, 0, ?, 0)`,
        tId,
        slot,
        m.name!.trim(),
        m.phone?.trim() || null,
        `ISAW-WC-${teamSuffix}-${slot}`,
        lat,
        lng,
        foodId
      );
      slot++;
    }

    return tId;
  });

  const hydrated = await hydrateMisaTeam(createdTeamId);
  res.status(201).json({ success: true, team: hydrated });
});

async function addOrJoinMisaMember(params: {
  teamId: number;
  actingUserId: number;
  attachUserId: number | null;
  memberName: string;
  phone?: string | null;
  preferredFoodId?: string;
}) {
  const team = await db.get<{
    id: number;
    team_code: string;
    creator_user_id: number;
    location_name: string;
    base_lat: number;
    base_lng: number;
    payment_mode: string;
    paid_days: number;
    used_days: number;
  }>(`SELECT * FROM misa_teams WHERE id = ?`, params.teamId);

  if (!team) {
    return { status: 404, error: 'Team not found.' };
  }

  const existingMembers = await db.all<{ slot_number: number; user_id: number | null }>(
    `SELECT slot_number, user_id FROM misa_team_members WHERE team_id = ? ORDER BY slot_number ASC`,
    team.id
  );
  if (existingMembers.length >= 5) {
    return { status: 400, error: 'This team already has all 5 members.' };
  }
  if (params.attachUserId && existingMembers.some((m) => m.user_id === params.attachUserId)) {
    return { status: 409, error: 'Your account is already a member of this team.' };
  }

  const usedSlots = new Set(existingMembers.map((m) => m.slot_number));
  let nextSlot = 1;
  while (usedSlots.has(nextSlot) && nextSlot <= 5) nextSlot++;
  if (nextSlot > 5) {
    return { status: 400, error: 'All 5 slots are full.' };
  }

  const validFoodIds = new Set<string>(MISA_150_MENU.map((f) => f.id));
  const foodId =
    params.preferredFoodId && validFoodIds.has(params.preferredFoodId) ? params.preferredFoodId : 'beyaynetu';
  const suffix = team.team_code.replace('MISA-', '') || String(team.id);
  const walletCode = `ISAW-WC-${suffix}-${nextSlot}`;

  const initialPaid = team.payment_mode === 'single_payer' ? team.paid_days : 0;
  const initialUsed = team.payment_mode === 'single_payer' ? team.used_days : 0;

  await db.run(
    `INSERT INTO misa_team_members
     (team_id, slot_number, user_id, member_name, phone, wallet_card_code, lat, lng, distance_meters, preferred_food_id, paid_days, used_days, is_creator)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?, 0)`,
    team.id,
    nextSlot,
    params.attachUserId,
    params.memberName,
    params.phone || null,
    walletCode,
    team.base_lat,
    team.base_lng,
    foodId,
    initialPaid,
    initialUsed
  );

  return { status: 201, team: await hydrateMisaTeam(team.id) };
}

app.post('/api/misa/teams/:id/members', authenticateToken, async (req: AuthedRequest, res) => {
  const teamId = Number(req.params.id);
  const team = await db.get<{ creator_user_id: number }>(
    `SELECT creator_user_id FROM misa_teams WHERE id = ?`,
    teamId
  );
  if (!team) {
    res.status(404).json({ error: 'Team not found.' });
    return;
  }
  if (team.creator_user_id !== req.user!.id && req.user!.role !== 'admin') {
    res.status(403).json({ error: 'Only the team creator can directly add teammates (or teammates can join with the invite code).' });
    return;
  }
  const { member_name, phone, preferred_food_id } = req.body as {
    member_name?: string;
    phone?: string;
    preferred_food_id?: string;
  };
  if (!member_name?.trim() || member_name.trim().length < 2) {
    res.status(400).json({ error: 'Member name (at least 2 characters) is required.' });
    return;
  }

  const result = await addOrJoinMisaMember({
    teamId,
    actingUserId: req.user!.id,
    attachUserId: null,
    memberName: member_name.trim(),
    phone: phone?.trim() || null,
    preferredFoodId: preferred_food_id,
  });
  if (result.error) {
    res.status(result.status).json({ error: result.error });
    return;
  }
  res.status(201).json({ success: true, team: result.team });
});

app.post('/api/misa/teams/join', authenticateToken, async (req: AuthedRequest, res) => {
  const { team_code, member_name, phone, preferred_food_id } = req.body as {
    team_code?: string;
    member_name?: string;
    phone?: string;
    preferred_food_id?: string;
  };
  const code = String(team_code || '').trim().toUpperCase();
  if (!code) {
    res.status(400).json({ error: 'Team invite code is required.' });
    return;
  }
  const team = await db.get<{ id: number }>(`SELECT id FROM misa_teams WHERE UPPER(team_code) = ?`, code);
  if (!team) {
    res.status(404).json({ error: `Team code "${code}" not found.` });
    return;
  }

  const userPhone =
    phone?.trim() ||
    (req.user!.phone && !req.user!.phone.startsWith('google:') && !req.user!.phone.startsWith('firebase:')
      ? req.user!.phone
      : null);

  const result = await addOrJoinMisaMember({
    teamId: team.id,
    actingUserId: req.user!.id,
    attachUserId: req.user!.id,
    memberName: member_name?.trim() || req.user!.name,
    phone: userPhone,
    preferredFoodId: preferred_food_id,
  });
  if (result.error) {
    res.status(result.status).json({ error: result.error });
    return;
  }
  res.status(201).json({ success: true, team: result.team });
});

app.patch('/api/misa/teams/:id/settings', authenticateToken, async (req: AuthedRequest, res) => {
  const teamId = Number(req.params.id);
  const team = await db.get<{ id: number; creator_user_id: number }>(
    `SELECT id, creator_user_id FROM misa_teams WHERE id = ?`,
    teamId
  );
  if (!team) {
    res.status(404).json({ error: 'Team not found.' });
    return;
  }
  const membership = await db.get<{ id: number }>(
    `SELECT id FROM misa_team_members WHERE team_id = ? AND user_id = ?`,
    teamId,
    req.user!.id
  );
  const isCreator = team.creator_user_id === req.user!.id || req.user!.role === 'admin';
  if (!isCreator && !membership) {
    res.status(403).json({ error: 'You do not belong to this team.' });
    return;
  }

  const {
    service_mode,
    payment_mode,
    plan_days,
    member_id,
    preferred_food_id,
    member_selections,
  } = req.body as {
    service_mode?: 'mesob' | 'separate';
    payment_mode?: 'single_payer' | 'equb';
    plan_days?: number;
    member_id?: number;
    preferred_food_id?: string;
    member_selections?: Array<{ member_id: number; preferred_food_id: string }>;
  };

  if (isCreator) {
    if (service_mode === 'mesob' || service_mode === 'separate') {
      await db.run(`UPDATE misa_teams SET service_mode = ? WHERE id = ?`, service_mode, teamId);
    }
    if (payment_mode === 'single_payer' || payment_mode === 'equb') {
      await db.run(`UPDATE misa_teams SET payment_mode = ? WHERE id = ?`, payment_mode, teamId);
    }
    if (plan_days !== undefined) {
      const safeDays = Math.min(14, Math.max(1, Math.round(Number(plan_days) || 5)));
      await db.run(`UPDATE misa_teams SET plan_days = ? WHERE id = ?`, safeDays, teamId);
    }
  }

  const validFoodIds = new Set<string>(MISA_150_MENU.map((f) => f.id));
  const selectionPairs: Array<{ member_id: number; preferred_food_id: string }> = [];
  if (member_id && preferred_food_id) {
    selectionPairs.push({ member_id: Number(member_id), preferred_food_id });
  }
  if (Array.isArray(member_selections)) {
    for (const s of member_selections) {
      if (s && s.member_id && s.preferred_food_id) {
        selectionPairs.push({ member_id: Number(s.member_id), preferred_food_id: s.preferred_food_id });
      }
    }
  }

  for (const pair of selectionPairs) {
    if (!validFoodIds.has(pair.preferred_food_id)) continue;
    const targetMember = await db.get<{ id: number; user_id: number | null }>(
      `SELECT id, user_id FROM misa_team_members WHERE id = ? AND team_id = ?`,
      pair.member_id,
      teamId
    );
    if (targetMember && (isCreator || targetMember.user_id === req.user!.id)) {
      await db.run(
        `UPDATE misa_team_members SET preferred_food_id = ? WHERE id = ?`,
        pair.preferred_food_id,
        targetMember.id
      );
    }
  }

  res.json({ success: true, team: await hydrateMisaTeam(teamId) });
});

app.post('/api/misa/teams/:id/pay', authenticateToken, async (req: AuthedRequest, res) => {
  const teamId = Number(req.params.id);
  const team = await db.get<{
    id: number;
    team_name: string;
    creator_user_id: number;
    payment_mode: string;
    plan_days: number;
    paid_days: number;
    used_days: number;
    equb_round: number;
  }>(`SELECT * FROM misa_teams WHERE id = ?`, teamId);
  if (!team) {
    res.status(404).json({ error: 'Team not found.' });
    return;
  }

  const members = await db.all<{
    id: number;
    slot_number: number;
    user_id: number | null;
    member_name: string;
    paid_days: number;
    used_days: number;
  }>(`SELECT * FROM misa_team_members WHERE team_id = ? ORDER BY slot_number ASC`, teamId);
  const isMember =
    team.creator_user_id === req.user!.id ||
    req.user!.role === 'admin' ||
    members.some((m) => m.user_id === req.user!.id);
  if (!isMember) {
    res.status(403).json({ error: 'Only team members can fund this iSaw Wallet Card.' });
    return;
  }

  const { scope, member_id, days, payment_method, payment_reference } = req.body as {
    scope?: 'team_plan' | 'equb_round' | 'member';
    member_id?: number;
    days?: number;
    payment_method?: string;
    payment_reference?: string;
  };

  const payMethod = payment_method?.trim() || 'Telebirr';
  const payRef = payment_reference?.trim() || `M150-${Math.floor(100000 + Math.random() * 900000)}`;
  const targetDays = Math.min(14, Math.max(1, Math.round(Number(days) || team.plan_days || 5)));

  await db.transaction(async (tx) => {
    if (scope === 'member' && member_id) {
      const m = members.find((x) => x.id === Number(member_id));
      if (!m) throw new Error('Member not found.');
      const amount = targetDays * 150;
      await tx.run(`UPDATE misa_team_members SET paid_days = paid_days + ? WHERE id = ?`, targetDays, m.id);
      await tx.run(
        `INSERT INTO misa_wallet_transactions (team_id, member_id, actor_name, tx_type, days_delta, amount_etb, payment_method, payment_reference, note)
         VALUES (?, ?, ?, 'member_topup', ?, ?, ?, ?, ?)`,
        teamId,
        m.id,
        m.member_name,
        targetDays,
        amount,
        payMethod,
        payRef,
        `${m.member_name} funded ${targetDays} day(s) on iSaw Wallet Card`
      );
      return;
    }

    if (scope === 'equb_round') {
      const payerIndex = (Math.max(1, team.equb_round) - 1) % Math.max(1, members.length);
      const payer = members.find((m) => m.id === Number(member_id)) || members[payerIndex];
      const memberCount = Math.max(1, members.length);
      const amount = targetDays * memberCount * 150;

      for (const m of members) {
        await tx.run(`UPDATE misa_team_members SET paid_days = paid_days + ? WHERE id = ?`, targetDays, m.id);
      }
      if (payer) {
        await tx.run(
          `UPDATE misa_team_members SET equb_contributions = equb_contributions + 1 WHERE id = ?`,
          payer.id
        );
      }
      const nextRound = (Math.max(1, team.equb_round) % memberCount) + 1;
      await tx.run(
        `UPDATE misa_teams SET paid_days = paid_days + ?, equb_round = ?, payment_mode = 'equb' WHERE id = ?`,
        targetDays,
        nextRound,
        teamId
      );
      await tx.run(
        `INSERT INTO misa_wallet_transactions (team_id, member_id, actor_name, tx_type, days_delta, amount_etb, payment_method, payment_reference, note)
         VALUES (?, ?, ?, 'equb_turn', ?, ?, ?, ?, ?)`,
        teamId,
        payer?.id ?? null,
        payer?.member_name || req.user!.name,
        targetDays,
        amount,
        `Equb (${payMethod})`,
        payRef,
        `Equb Round #${team.equb_round} paid by ${payer?.member_name || req.user!.name} for ${memberCount} members × ${targetDays} day(s)`
      );
      return;
    }

    // Default: Single payer funds all team members upfront (day 1 -> full green!)
    const payer = members.find((m) => m.id === Number(member_id)) || members[0];
    const memberCount = Math.max(1, members.length);
    const amount = targetDays * memberCount * 150;
    for (const m of members) {
      await tx.run(`UPDATE misa_team_members SET paid_days = paid_days + ? WHERE id = ?`, targetDays, m.id);
    }
    await tx.run(`UPDATE misa_teams SET paid_days = paid_days + ? WHERE id = ?`, targetDays, teamId);
    await tx.run(
      `INSERT INTO misa_wallet_transactions (team_id, member_id, actor_name, tx_type, days_delta, amount_etb, payment_method, payment_reference, note)
       VALUES (?, ?, ?, 'topup_all', ?, ?, ?, ?, ?)`,
      teamId,
      payer?.id ?? null,
      payer?.member_name || req.user!.name,
      targetDays,
      amount,
      payMethod,
      payRef,
      `${payer?.member_name || req.user!.name} prepaid ${targetDays} day(s) for all ${memberCount} members (${amount.toLocaleString()} ETB)`
    );
  });

  res.json({ success: true, team: await hydrateMisaTeam(teamId) });
});

app.post('/api/misa/teams/:id/order', authenticateToken, async (req: AuthedRequest, res) => {
  const teamId = Number(req.params.id);
  const team = await db.get<{
    id: number;
    team_name: string;
    creator_user_id: number;
    creator_name: string;
    location_name: string;
    base_lat: number;
    base_lng: number;
    service_mode: 'mesob' | 'separate';
    plan_days: number;
    paid_days: number;
    used_days: number;
    streak_days: number;
  }>(`SELECT * FROM misa_teams WHERE id = ?`, teamId);
  if (!team) {
    res.status(404).json({ error: 'Team not found.' });
    return;
  }

  const members = await db.all<{
    id: number;
    slot_number: number;
    user_id: number | null;
    member_name: string;
    lat: number;
    lng: number;
    distance_meters: number;
    preferred_food_id: string;
    paid_days: number;
    used_days: number;
  }>(`SELECT * FROM misa_team_members WHERE team_id = ? ORDER BY slot_number ASC`, teamId);

  const isMember =
    team.creator_user_id === req.user!.id ||
    req.user!.role === 'admin' ||
    members.some((m) => m.user_id === req.user!.id);
  if (!isMember) {
    res.status(403).json({ error: 'Only team members can place a group lunch order.' });
    return;
  }
  if (members.length < 5) {
    res.status(400).json({
      error: `ምሳ በ 150 group orders require 5 members (${members.length}/5 added so far). Add or invite ${5 - members.length} more teammate(s).`,
    });
    return;
  }

  const unpaid = members.filter((m) => m.paid_days - m.used_days < 1);
  if (unpaid.length > 0) {
    res.status(402).json({
      error: `iSaw Wallet Card is RED for ${unpaid.map((u) => u.member_name).join(', ')}. Pay for today or fund the team plan first.`,
    });
    return;
  }

  const { service_mode, selections } = req.body as {
    service_mode?: 'mesob' | 'separate';
    selections?: Record<string, string>;
  };
  const chosenMode: 'mesob' | 'separate' =
    service_mode === 'separate' || service_mode === 'mesob' ? service_mode : team.service_mode;

  const menuMap = new Map<string, (typeof MISA_150_MENU)[number]>(
    MISA_150_MENU.map((f) => [f.id, f])
  );
  const itemsPayload = members.map((m) => {
    const reqFoodId = selections?.[String(m.id)] || m.preferred_food_id || 'beyaynetu';
    const dish = menuMap.get(reqFoodId) || MISA_150_MENU[0];
    return {
      member_id: m.id,
      slot_number: m.slot_number,
      member_name: m.member_name,
      food_id: dish.id,
      food_name_en: dish.name_en,
      food_name_am: dish.name_am,
      price_etb: 150,
    };
  });

  const orderCode = `M150-${Math.floor(100000 + Math.random() * 900000)}`;
  const nextDayNum = team.used_days + 1;
  const nextStreak = team.streak_days + 1;
  const unlockedRewardNow = nextStreak > 0 && nextStreak % 5 === 0 ? 1 : 0;

  await db.transaction(async (tx) => {
    for (const item of itemsPayload) {
      await tx.run(
        `UPDATE misa_team_members SET used_days = used_days + 1, preferred_food_id = ? WHERE id = ?`,
        item.food_id,
        item.member_id
      );
    }

    await tx.run(
      `UPDATE misa_teams
       SET used_days = used_days + 1,
           service_mode = ?,
           streak_days = ?,
           free_meals_unlocked = free_meals_unlocked + ?
       WHERE id = ?`,
      chosenMode,
      nextStreak,
      unlockedRewardNow,
      teamId
    );

    await tx.run(
      `INSERT INTO misa_orders
       (team_id, order_code, day_number, service_mode, items_json, member_count, total_etb, is_free_reward, delivery_to_name, delivery_location, status)
       VALUES (?, ?, ?, ?, ?, 5, 750, 0, ?, ?, 'preparing')`,
      teamId,
      orderCode,
      nextDayNum,
      chosenMode,
      JSON.stringify(itemsPayload),
      team.creator_name,
      team.location_name
    );

    await tx.run(
      `INSERT INTO misa_wallet_transactions (team_id, member_id, actor_name, tx_type, days_delta, amount_etb, payment_method, payment_reference, note)
       VALUES (?, NULL, ?, 'daily_order', -1, 750, 'iSaw Wallet Card', ?, ?)`,
      teamId,
      req.user!.name,
      orderCode,
      `Day #${nextDayNum} lunch ordered (${chosenMode === 'mesob' ? '5 Foods in 1 Mesob' : '5 Separate Dishes'}) — 1 day deducted from each wallet card`
    );
  });

  if (unlockedRewardNow) {
    await createNotification(
      team.creator_user_id,
      `Free Meal Unlocked (${team.team_name})`,
      `All 5 members ordered for 5 days! Claim 1 free 150 ETB meal delivered to ${team.creator_name}.`,
      'system',
      'misa150'
    );
  }

  res.status(201).json({
    success: true,
    order_code: orderCode,
    unlocked_free_meal: unlockedRewardNow > 0,
    team: await hydrateMisaTeam(teamId),
  });
});

app.post('/api/misa/teams/:id/claim-reward', authenticateToken, async (req: AuthedRequest, res) => {
  const teamId = Number(req.params.id);
  const team = await db.get<{
    id: number;
    team_name: string;
    creator_user_id: number;
    creator_name: string;
    location_name: string;
    free_meals_unlocked: number;
    free_meals_claimed: number;
    used_days: number;
  }>(`SELECT * FROM misa_teams WHERE id = ?`, teamId);
  if (!team) {
    res.status(404).json({ error: 'Team not found.' });
    return;
  }

  const membership = await db.get<{ id: number }>(
    `SELECT id FROM misa_team_members WHERE team_id = ? AND user_id = ?`,
    teamId,
    req.user!.id
  );
  if (team.creator_user_id !== req.user!.id && !membership && req.user!.role !== 'admin') {
    res.status(403).json({ error: 'Only team members can claim this reward.' });
    return;
  }
  if (team.free_meals_unlocked <= team.free_meals_claimed) {
    res.status(400).json({ error: 'Order for 5 full days with all 5 members to unlock your next free meal.' });
    return;
  }

  const { food_id } = req.body as { food_id?: string };
  const dish = MISA_150_MENU.find((f) => f.id === food_id) || MISA_150_MENU[0];
  const rewardCode = `M150-FREE-${Math.floor(10000 + Math.random() * 90000)}`;

  await db.transaction(async (tx) => {
    await tx.run(
      `UPDATE misa_teams SET free_meals_claimed = free_meals_claimed + 1 WHERE id = ?`,
      teamId
    );
    await tx.run(
      `INSERT INTO misa_orders
       (team_id, order_code, day_number, service_mode, items_json, member_count, total_etb, is_free_reward, delivery_to_name, delivery_location, status)
       VALUES (?, ?, ?, 'separate', ?, 1, 0, 1, ?, ?, 'dispatched_free_reward')`,
      teamId,
      rewardCode,
      team.used_days,
      JSON.stringify([
        {
          slot_number: 1,
          member_name: `${team.creator_name} (Team Creator Bonus)`,
          food_id: dish.id,
          food_name_en: dish.name_en,
          food_name_am: dish.name_am,
          price_etb: 0,
        },
      ]),
      team.creator_name,
      team.location_name
    );
    await tx.run(
      `INSERT INTO misa_wallet_transactions (team_id, member_id, actor_name, tx_type, days_delta, amount_etb, payment_method, payment_reference, note)
       VALUES (?, NULL, ?, 'free_reward', 0, 0, '5-Day Streak Reward', ?, ?)`,
      teamId,
      team.creator_name,
      rewardCode,
      `Free 150 ETB bonus meal (${dish.name_en}) dispatched to team creator ${team.creator_name}`
    );
  });

  res.status(201).json({
    success: true,
    reward_code: rewardCode,
    delivered_to: team.creator_name,
    team: await hydrateMisaTeam(teamId),
  });
});

// ============================================================================
// DELALAW (BROKER: HOUSES SELL/BUY/RENT & HOME HELPER HIRING / WORK)
// ============================================================================

const DELALAW_BROKER_PHONE = '0949497301';
const DELALAW_BROKER_TELEGRAM = 'https://t.me/+5ac4KFKKo_xlZDI8';

async function resolveOptionalUser(req: AuthedRequest) {
  try {
    const authHeader = req.headers.authorization;
    const token = authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : null;
    if (!token) return null;
    const decoded = verifyToken(token);
    if (!decoded) return null;
    const user = await db.get<AuthedRequest['user']>(
      `SELECT id, name, phone, email, role, region, pickup_address, is_online, status, auth_provider, avatar_url
       FROM users WHERE id = ?`,
      decoded.id
    );
    if (!user || user.status === 'suspended' || user.status === 'inactive') return null;
    req.user = user;
    return user;
  } catch {
    return null;
  }
}

function parseBrokerPhone(raw?: string | null): string | null {
  const cleaned = String(raw || '').trim();
  if (!cleaned) return null;
  const local = normalizeLocalEthiopianPhone(cleaned);
  if (!local) return null;
  if (/^0[79]\d{8}$/.test(local)) return local;
  return null;
}

function genDelalawCode(prefix: string): string {
  const num = crypto.randomInt(100000, 999999);
  return `${prefix}-${num}`;
}

app.get('/api/delalaw/overview', async (req: AuthedRequest, res) => {
  const currentUser = await resolveOptionalUser(req);
  const isAdmin = currentUser?.role === 'admin';

  const housesRaw = await db.all<{
    id: number;
    listing_code: string;
    user_id: number | null;
    listing_type: 'sell' | 'rent';
    title: string;
    subcity: string;
    known_place: string;
    price_etb: number;
    bedrooms: number | null;
    area_sqm: number | null;
    description: string | null;
    owner_name: string | null;
    owner_phone: string;
    status: 'active' | 'pending' | 'closed';
    created_at: string;
  }>(
    isAdmin
      ? `SELECT * FROM delalaw_houses ORDER BY id DESC LIMIT 100`
      : `SELECT id, listing_code, user_id, listing_type, title, subcity, known_place, price_etb, bedrooms, area_sqm, description, status, created_at
         FROM delalaw_houses
         WHERE status = 'active'
         ORDER BY id DESC LIMIT 100`
  );

  const helpersRaw = await db.all<{
    id: number;
    helper_code: string;
    user_id: number | null;
    full_name: string;
    preferred_subcity: string;
    preferred_place: string;
    worker_phone: string;
    min_salary_etb: number;
    work_arrangement: 'live_in' | 'daily_commute' | 'flexible';
    skills_note: string | null;
    status: 'available' | 'placed' | 'paused';
    created_at: string;
  }>(
    isAdmin
      ? `SELECT * FROM delalaw_helpers ORDER BY id DESC LIMIT 100`
      : `SELECT id, helper_code, user_id, full_name, preferred_subcity, preferred_place, min_salary_etb, work_arrangement, skills_note, status, created_at
         FROM delalaw_helpers
         WHERE status = 'available'
         ORDER BY id DESC LIMIT 100`
  );

  const hireRequestsRaw = await db.all<{
    id: number;
    request_code: string;
    helper_id: number | null;
    employer_name: string;
    employer_phone: string;
    work_subcity: string;
    work_place: string;
    max_salary_etb: number;
    notes: string | null;
    status: 'open' | 'matched' | 'closed';
    created_at: string;
    helper_name?: string | null;
    helper_code?: string | null;
    worker_phone?: string | null;
  }>(
    isAdmin
      ? `SELECT hr.*, h.full_name AS helper_name, h.helper_code AS helper_code, h.worker_phone AS worker_phone
         FROM delalaw_hire_requests hr
         LEFT JOIN delalaw_helpers h ON h.id = hr.helper_id
         ORDER BY hr.id DESC LIMIT 100`
      : `SELECT id, request_code, helper_id, work_subcity, work_place, max_salary_etb, notes, status, created_at
         FROM delalaw_hire_requests
         WHERE status = 'open'
         ORDER BY id DESC LIMIT 50`
  );

  const houseInquiries = isAdmin
    ? await db.all<{
        id: number;
        inquiry_code: string;
        house_id: number | null;
        inquiry_type: 'buy' | 'rent';
        inquirer_name: string;
        inquirer_phone: string;
        preferred_subcity: string | null;
        max_budget_etb: number | null;
        message: string | null;
        status: 'new' | 'contacted' | 'closed';
        created_at: string;
        listing_code?: string | null;
        house_title?: string | null;
        house_subcity?: string | null;
        house_place?: string | null;
        house_price_etb?: number | null;
        owner_name?: string | null;
        owner_phone?: string | null;
      }>(
        `SELECT inq.*, h.listing_code AS listing_code, h.title AS house_title, h.subcity AS house_subcity,
                h.known_place AS house_place, h.price_etb AS house_price_etb,
                h.owner_name AS owner_name, h.owner_phone AS owner_phone
         FROM delalaw_house_inquiries inq
         LEFT JOIN delalaw_houses h ON h.id = inq.house_id
         ORDER BY inq.id DESC LIMIT 100`
      )
    : [];

  // Enforce strict server-side projection: never serialize customer/worker/owner phone numbers unless admin
  const houses = housesRaw.map((h) => ({
    id: h.id,
    listing_code: h.listing_code,
    listing_type: h.listing_type,
    title: h.title,
    subcity: h.subcity,
    known_place: h.known_place,
    price_etb: h.price_etb,
    bedrooms: h.bedrooms,
    area_sqm: h.area_sqm,
    description: h.description,
    status: h.status,
    created_at: h.created_at,
    phone_hidden: !isAdmin,
    broker_phone: DELALAW_BROKER_PHONE,
    broker_telegram: DELALAW_BROKER_TELEGRAM,
    ...(isAdmin ? { owner_name: h.owner_name, owner_phone: h.owner_phone } : {}),
  }));

  const helpers = helpersRaw.map((w) => ({
    id: w.id,
    helper_code: w.helper_code,
    full_name: w.full_name,
    preferred_subcity: w.preferred_subcity,
    preferred_place: w.preferred_place,
    min_salary_etb: w.min_salary_etb,
    work_arrangement: w.work_arrangement,
    skills_note: w.skills_note,
    status: w.status,
    created_at: w.created_at,
    phone_hidden: !isAdmin,
    broker_phone: DELALAW_BROKER_PHONE,
    broker_telegram: DELALAW_BROKER_TELEGRAM,
    ...(isAdmin ? { worker_phone: w.worker_phone } : {}),
  }));

  const hireRequests = hireRequestsRaw.map((hr) => ({
    id: hr.id,
    request_code: hr.request_code,
    helper_id: hr.helper_id,
    work_subcity: hr.work_subcity,
    work_place: hr.work_place,
    max_salary_etb: hr.max_salary_etb,
    notes: hr.notes,
    status: hr.status,
    created_at: hr.created_at,
    phone_hidden: !isAdmin,
    broker_phone: DELALAW_BROKER_PHONE,
    ...(isAdmin
      ? {
          employer_name: hr.employer_name,
          employer_phone: hr.employer_phone,
          helper_name: hr.helper_name ?? null,
          helper_code: hr.helper_code ?? null,
          worker_phone: hr.worker_phone ?? null,
        }
      : {}),
  }));

  res.json({
    is_admin_view: isAdmin,
    broker_phone: DELALAW_BROKER_PHONE,
    broker_telegram: DELALAW_BROKER_TELEGRAM,
    houses,
    helpers,
    hire_requests: hireRequests,
    house_inquiries: houseInquiries,
  });
});

app.post('/api/delalaw/houses', async (req: AuthedRequest, res) => {
  const currentUser = await resolveOptionalUser(req);
  if (!checkRateLimit('delalaw_house_post', getClientIp(req), 12, 15 * 60 * 1000)) {
    res.status(429).json({ error: 'Too many house posts. Please try again in a few minutes.' });
    return;
  }

  const {
    listing_type,
    title,
    subcity,
    known_place,
    price_etb,
    bedrooms,
    area_sqm,
    description,
    owner_name,
    owner_phone,
  } = req.body as {
    listing_type?: string;
    title?: string;
    subcity?: string;
    known_place?: string;
    price_etb?: number | string;
    bedrooms?: number | string | null;
    area_sqm?: number | string | null;
    description?: string;
    owner_name?: string;
    owner_phone?: string;
  };

  const cleanType: 'sell' | 'rent' = listing_type === 'rent' ? 'rent' : 'sell';
  const cleanSubcity = String(subcity || '').trim();
  const cleanPlace = String(known_place || '').trim();
  const numericPrice = Number(price_etb);
  const validPhone = parseBrokerPhone(owner_phone);

  if (!cleanSubcity) {
    res.status(400).json({ error: 'Subcity is required.' });
    return;
  }
  if (cleanPlace.length < 2) {
    res.status(400).json({ error: 'Known place / landmark is required.' });
    return;
  }
  if (!Number.isFinite(numericPrice) || numericPrice <= 0) {
    res.status(400).json({ error: 'Enter a valid price in ETB.' });
    return;
  }
  if (!validPhone) {
    res.status(400).json({ error: 'Enter a valid Ethiopian phone number (09... or 07...).' });
    return;
  }

  const bedNum = bedrooms !== undefined && bedrooms !== null && String(bedrooms).trim() !== ''
    ? Math.max(0, Math.min(30, Math.round(Number(bedrooms))))
    : null;
  const sqmNum = area_sqm !== undefined && area_sqm !== null && String(area_sqm).trim() !== ''
    ? Math.max(10, Math.min(50000, Math.round(Number(area_sqm))))
    : null;

  const autoTitle =
    String(title || '').trim() ||
    `${bedNum ? `${bedNum}-Bed ` : ''}House ${cleanType === 'sell' ? 'for Sale' : 'for Rent'} · ${cleanPlace}`;
  const listingCode = genDelalawCode('DLH');

  const ins = await db.run(
    `INSERT INTO delalaw_houses
     (listing_code, user_id, listing_type, title, subcity, known_place, price_etb, bedrooms, area_sqm, description, owner_name, owner_phone, status)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active')`,
    listingCode,
    currentUser?.id ?? null,
    cleanType,
    autoTitle.slice(0, 200),
    cleanSubcity.slice(0, 100),
    cleanPlace.slice(0, 220),
    numericPrice,
    bedNum,
    sqmNum,
    description ? String(description).trim().slice(0, 1000) : null,
    owner_name ? String(owner_name).trim().slice(0, 120) : currentUser?.name || null,
    validPhone
  );

  await notifyAdmins(
    `Delalaw House ${cleanType === 'sell' ? 'Sale' : 'Rent'} (${listingCode})`,
    `${cleanSubcity} · ${cleanPlace} · ${numericPrice.toLocaleString()} ETB · Owner Phone: ${validPhone}`,
    'delalaw',
    'admin'
  );
  void notifyTelegramAdmins(
    'delalaw_house',
    `Delalaw New House (${cleanType.toUpperCase()})\nCode: ${listingCode}\nSubcity: ${cleanSubcity}\nPlace: ${cleanPlace}\nPrice: ${numericPrice.toLocaleString()} ETB\nOwner Phone: ${validPhone}`
  );
  broadcastRealtime('delivery:sync', { kind: 'delalaw_updated' });

  res.status(201).json({
    success: true,
    id: ins.lastInsertRowid,
    listing_code: listingCode,
    broker_phone: DELALAW_BROKER_PHONE,
    broker_telegram: DELALAW_BROKER_TELEGRAM,
    message: 'House posted. Your phone number is hidden from public buyers and visible only to Admin.',
  });
});

app.post('/api/delalaw/houses/inquire', async (req: AuthedRequest, res) => {
  const currentUser = await resolveOptionalUser(req);
  if (!checkRateLimit('delalaw_inq_post', getClientIp(req), 15, 15 * 60 * 1000)) {
    res.status(429).json({ error: 'Too many requests. Please call 0949497301 directly.' });
    return;
  }

  const { house_id, inquiry_type, inquirer_name, inquirer_phone, preferred_subcity, max_budget_etb, message } =
    req.body as {
      house_id?: number | null;
      inquiry_type?: string;
      inquirer_name?: string;
      inquirer_phone?: string;
      preferred_subcity?: string;
      max_budget_etb?: number | string | null;
      message?: string;
    };

  const cleanName = String(inquirer_name || '').trim();
  const validPhone = parseBrokerPhone(inquirer_phone);
  if (cleanName.length < 2) {
    res.status(400).json({ error: 'Your name is required.' });
    return;
  }
  if (!validPhone) {
    res.status(400).json({ error: 'Enter a valid Ethiopian phone number (09... or 07...).' });
    return;
  }

  let houseRow: {
    id: number;
    listing_code: string;
    listing_type: 'sell' | 'rent';
    subcity: string;
    known_place: string;
    price_etb: number;
    owner_phone: string;
  } | undefined;
  if (house_id) {
    houseRow = await db.get(
      `SELECT id, listing_code, listing_type, subcity, known_place, price_etb, owner_phone FROM delalaw_houses WHERE id = ?`,
      Number(house_id)
    );
    if (!houseRow) {
      res.status(404).json({ error: 'Selected house listing was not found.' });
      return;
    }
  }

  const cleanType: 'buy' | 'rent' =
    inquiry_type === 'rent' || houseRow?.listing_type === 'rent' ? 'rent' : 'buy';
  const budget = max_budget_etb !== undefined && max_budget_etb !== null && String(max_budget_etb).trim() !== ''
    ? Number(max_budget_etb)
    : null;
  const inquiryCode = genDelalawCode('DLI');

  await db.run(
    `INSERT INTO delalaw_house_inquiries
     (inquiry_code, house_id, user_id, inquiry_type, inquirer_name, inquirer_phone, preferred_subcity, max_budget_etb, message, status)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'new')`,
    inquiryCode,
    houseRow?.id ?? null,
    currentUser?.id ?? null,
    cleanType,
    cleanName.slice(0, 120),
    validPhone,
    preferred_subcity ? String(preferred_subcity).trim().slice(0, 100) : houseRow?.subcity ?? null,
    Number.isFinite(budget) && (budget ?? 0) > 0 ? budget : null,
    message ? String(message).trim().slice(0, 1000) : null
  );

  await notifyAdmins(
    `Delalaw House ${cleanType === 'buy' ? 'Buyer' : 'Renter'} Lead (${inquiryCode})`,
    `${cleanName} (${validPhone}) interested in ${
      houseRow
        ? `${houseRow.listing_code} (${houseRow.subcity} · ${houseRow.known_place}, Owner: ${houseRow.owner_phone})`
        : `${preferred_subcity || 'Addis Ababa'} house`
    }`,
    'delalaw',
    'admin'
  );
  void notifyTelegramAdmins(
    'delalaw_house_inquiry',
    `Delalaw House Lead (${inquiryCode})\nClient: ${cleanName} (${validPhone})\nType: ${cleanType.toUpperCase()}${
      houseRow
        ? `\nHouse: ${houseRow.listing_code} (${houseRow.subcity} - ${houseRow.known_place})\nOwner Phone: ${houseRow.owner_phone}`
        : `\nSubcity: ${preferred_subcity || 'Any'}`
    }`
  );
  broadcastRealtime('delivery:sync', { kind: 'delalaw_updated' }, { roles: ['admin'] });

  res.status(201).json({
    success: true,
    inquiry_code: inquiryCode,
    broker_phone: DELALAW_BROKER_PHONE,
    broker_telegram: DELALAW_BROKER_TELEGRAM,
  });
});

app.post('/api/delalaw/helpers', async (req: AuthedRequest, res) => {
  const currentUser = await resolveOptionalUser(req);
  if (!checkRateLimit('delalaw_helper_post', getClientIp(req), 12, 15 * 60 * 1000)) {
    res.status(429).json({ error: 'Too many submissions. Please contact 0949497301.' });
    return;
  }

  const {
    full_name,
    preferred_subcity,
    preferred_place,
    worker_phone,
    min_salary_etb,
    work_arrangement,
    skills_note,
  } = req.body as {
    full_name?: string;
    preferred_subcity?: string;
    preferred_place?: string;
    worker_phone?: string;
    min_salary_etb?: number | string;
    work_arrangement?: string;
    skills_note?: string;
  };

  const cleanName = String(full_name || '').trim();
  const cleanSubcity = String(preferred_subcity || '').trim();
  const cleanPlace = String(preferred_place || '').trim();
  const validPhone = parseBrokerPhone(worker_phone);
  const salaryNum = Number(min_salary_etb);

  if (cleanName.length < 2) {
    res.status(400).json({ error: 'Worker name is required.' });
    return;
  }
  if (!cleanSubcity || cleanPlace.length < 2) {
    res.status(400).json({ error: 'Preferred work subcity and specific place are required.' });
    return;
  }
  if (!validPhone) {
    res.status(400).json({ error: 'Enter a valid Ethiopian phone number (09... or 07...).' });
    return;
  }
  if (!Number.isFinite(salaryNum) || salaryNum <= 0) {
    res.status(400).json({ error: 'Enter a valid minimum monthly salary in ETB.' });
    return;
  }

  const arrangement: 'live_in' | 'daily_commute' | 'flexible' =
    work_arrangement === 'live_in' || work_arrangement === 'daily_commute'
      ? work_arrangement
      : 'flexible';
  const helperCode = genDelalawCode('DLW');

  const ins = await db.run(
    `INSERT INTO delalaw_helpers
     (helper_code, user_id, full_name, preferred_subcity, preferred_place, worker_phone, min_salary_etb, work_arrangement, skills_note, status)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'available')`,
    helperCode,
    currentUser?.id ?? null,
    cleanName.slice(0, 120),
    cleanSubcity.slice(0, 100),
    cleanPlace.slice(0, 220),
    validPhone,
    salaryNum,
    arrangement,
    skills_note ? String(skills_note).trim().slice(0, 1000) : null
  );

  await notifyAdmins(
    `Delalaw New Home Helper (${helperCode})`,
    `${cleanName} · Area: ${cleanSubcity} (${cleanPlace}) · Min Salary: ${salaryNum.toLocaleString()} ETB · Phone: ${validPhone}`,
    'delalaw',
    'admin'
  );
  void notifyTelegramAdmins(
    'delalaw_helper',
    `Delalaw Home Helper Registered (${helperCode})\nName: ${cleanName}\nWork Area: ${cleanSubcity} - ${cleanPlace}\nMin Salary: ${salaryNum.toLocaleString()} ETB\nWorker Phone: ${validPhone}`
  );
  broadcastRealtime('delivery:sync', { kind: 'delalaw_updated' });

  res.status(201).json({
    success: true,
    id: ins.lastInsertRowid,
    helper_code: helperCode,
    broker_phone: DELALAW_BROKER_PHONE,
    broker_telegram: DELALAW_BROKER_TELEGRAM,
    message: 'Profile posted. Your phone number is hidden from employers and visible only to Admin.',
  });
});

app.post('/api/delalaw/hire-requests', async (req: AuthedRequest, res) => {
  const currentUser = await resolveOptionalUser(req);
  if (!checkRateLimit('delalaw_hire_post', getClientIp(req), 12, 15 * 60 * 1000)) {
    res.status(429).json({ error: 'Too many requests. Please call 0949497301 directly.' });
    return;
  }

  const { helper_id, employer_name, employer_phone, work_subcity, work_place, max_salary_etb, notes } =
    req.body as {
      helper_id?: number | null;
      employer_name?: string;
      employer_phone?: string;
      work_subcity?: string;
      work_place?: string;
      max_salary_etb?: number | string;
      notes?: string;
    };

  const cleanName = String(employer_name || '').trim();
  const validPhone = parseBrokerPhone(employer_phone);
  const cleanSubcity = String(work_subcity || '').trim();
  const cleanPlace = String(work_place || '').trim();
  const maxSalary = Number(max_salary_etb);

  if (cleanName.length < 2) {
    res.status(400).json({ error: 'Employer name is required.' });
    return;
  }
  if (!validPhone) {
    res.status(400).json({ error: 'Enter a valid Ethiopian phone number (09... or 07...).' });
    return;
  }
  if (!cleanSubcity || cleanPlace.length < 2) {
    res.status(400).json({ error: 'Work subcity and specific place are required.' });
    return;
  }
  if (!Number.isFinite(maxSalary) || maxSalary <= 0) {
    res.status(400).json({ error: 'Enter a valid maximum monthly salary in ETB.' });
    return;
  }

  let matchedHelper: { id: number; helper_code: string; full_name: string; worker_phone: string } | undefined;
  if (helper_id) {
    matchedHelper = await db.get(
      `SELECT id, helper_code, full_name, worker_phone FROM delalaw_helpers WHERE id = ?`,
      Number(helper_id)
    );
    if (!matchedHelper) {
      res.status(404).json({ error: 'Selected helper profile was not found.' });
      return;
    }
  }

  const requestCode = genDelalawCode('DLR');
  await db.run(
    `INSERT INTO delalaw_hire_requests
     (request_code, helper_id, user_id, employer_name, employer_phone, work_subcity, work_place, max_salary_etb, notes, status)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'open')`,
    requestCode,
    matchedHelper?.id ?? null,
    currentUser?.id ?? null,
    cleanName.slice(0, 120),
    validPhone,
    cleanSubcity.slice(0, 100),
    cleanPlace.slice(0, 220),
    maxSalary,
    notes ? String(notes).trim().slice(0, 1000) : null
  );

  await notifyAdmins(
    `Delalaw Hire Request (${requestCode})`,
    `${cleanName} (${validPhone}) needs helper in ${cleanSubcity} (${cleanPlace}), Max ${maxSalary.toLocaleString()} ETB${
      matchedHelper ? ` · Selected: ${matchedHelper.full_name} (${matchedHelper.worker_phone})` : ''
    }`,
    'delalaw',
    'admin'
  );
  void notifyTelegramAdmins(
    'delalaw_hire_request',
    `Delalaw Hire Request (${requestCode})\nEmployer: ${cleanName} (${validPhone})\nWork Area: ${cleanSubcity} - ${cleanPlace}\nMax Salary: ${maxSalary.toLocaleString()} ETB${
      matchedHelper
        ? `\nMatched Helper: ${matchedHelper.full_name} (${matchedHelper.helper_code}) · Worker Phone: ${matchedHelper.worker_phone}`
        : ''
    }`
  );
  broadcastRealtime('delivery:sync', { kind: 'delalaw_updated' }, { roles: ['admin'] });

  res.status(201).json({
    success: true,
    request_code: requestCode,
    broker_phone: DELALAW_BROKER_PHONE,
    broker_telegram: DELALAW_BROKER_TELEGRAM,
  });
});

app.patch('/api/admin/delalaw/houses/:id', authenticateToken, requireRole('admin'), async (req, res) => {
  const id = Number(req.params.id);
  const { status } = req.body as { status?: string };
  if (status === 'delete') {
    await db.run(`DELETE FROM delalaw_houses WHERE id = ?`, id);
    broadcastRealtime('delivery:sync', { kind: 'delalaw_updated' });
    res.json({ success: true });
    return;
  }
  const safeStatus = status === 'pending' || status === 'closed' ? status : 'active';
  await db.run(`UPDATE delalaw_houses SET status = ? WHERE id = ?`, safeStatus, id);
  broadcastRealtime('delivery:sync', { kind: 'delalaw_updated' });
  res.json({ success: true, status: safeStatus });
});

app.patch('/api/admin/delalaw/helpers/:id', authenticateToken, requireRole('admin'), async (req, res) => {
  const id = Number(req.params.id);
  const { status } = req.body as { status?: string };
  if (status === 'delete') {
    await db.run(`DELETE FROM delalaw_helpers WHERE id = ?`, id);
    broadcastRealtime('delivery:sync', { kind: 'delalaw_updated' });
    res.json({ success: true });
    return;
  }
  const safeStatus = status === 'placed' || status === 'paused' ? status : 'available';
  await db.run(`UPDATE delalaw_helpers SET status = ? WHERE id = ?`, safeStatus, id);
  broadcastRealtime('delivery:sync', { kind: 'delalaw_updated' });
  res.json({ success: true, status: safeStatus });
});

app.patch('/api/admin/delalaw/inquiries/:id', authenticateToken, requireRole('admin'), async (req, res) => {
  const id = Number(req.params.id);
  const { status } = req.body as { status?: string };
  const safeStatus = status === 'contacted' || status === 'closed' ? status : 'new';
  await db.run(`UPDATE delalaw_house_inquiries SET status = ? WHERE id = ?`, safeStatus, id);
  broadcastRealtime('delivery:sync', { kind: 'delalaw_updated' }, { roles: ['admin'] });
  res.json({ success: true, status: safeStatus });
});

app.patch('/api/admin/delalaw/hire-requests/:id', authenticateToken, requireRole('admin'), async (req, res) => {
  const id = Number(req.params.id);
  const { status } = req.body as { status?: string };
  const safeStatus = status === 'matched' || status === 'closed' ? status : 'open';
  await db.run(`UPDATE delalaw_hire_requests SET status = ? WHERE id = ?`, safeStatus, id);
  broadcastRealtime('delivery:sync', { kind: 'delalaw_updated' }, { roles: ['admin'] });
  res.json({ success: true, status: safeStatus });
});

// ============================================================================
// VITE DEV / PRODUCTION STATIC SERVING
// ============================================================================

app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'API endpoint not found.' });
});

app.use((err: unknown, req: express.Request, res: express.Response, next: express.NextFunction) => {
  if (!req.path.startsWith('/api')) {
    next(err);
    return;
  }
  if (err && typeof err === 'object' && 'code' in err && (err as { code?: string }).code === 'LIMIT_FILE_SIZE') {
    res.status(400).json({ error: 'Uploaded image must be 5 MB or smaller.' });
    return;
  }
  const msg = err instanceof Error ? err.message : 'Unexpected server error.';
  res.status(400).json({ error: msg });
});

let appInitPromise: Promise<void> | null = null;

export function ensureAppReady(): Promise<void> {
  if (!appInitPromise) {
    appInitPromise = initDatabase().catch((err) => {
      appInitPromise = null;
      throw err;
    });
  }
  return appInitPromise;
}

async function startServer() {
  await ensureAppReady();

  if (process.env.NODE_ENV !== 'production') {
    const vitePkg = 'vite';
    const { createServer: createViteServer } = await import(/* @vite-ignore */ vitePkg);
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.join(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(
      `iSaw market server running on http://localhost:${PORT} [DB: ${isMysql ? 'MySQL (Aiven/External)' : 'Local SQLite'}]`
    );
    startTelegramPolling({
      onVerifyOrderPayment: (orderId, adminUser) =>
        executeOrderPaymentVerification(orderId, 'approve', adminUser),
    });
  });

  // Periodic stale delivery watchdog (every 60 minutes)
  setInterval(() => {
    void runStaleDeliveryScan().catch(() => {
      // ignore background timer failures
    });
  }, 60 * 60 * 1000);
}

if (!isServerless) {
  startServer().catch((err) => {
    console.error('Failed to start server:', err);
    process.exit(1);
  });
}

export default app;

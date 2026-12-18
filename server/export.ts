import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { db, getRawSqliteDb, MYSQL_SCHEMA_STATEMENTS } from './db.ts';

interface ZipEntry {
  name: string;
  data: Buffer;
}

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(buf: Buffer): number {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    crc = CRC_TABLE[(crc ^ buf[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

export function createZipBuffer(entries: ZipEntry[]): Buffer {
  const localParts: Buffer[] = [];
  const centralParts: Buffer[] = [];
  let offset = 0;

  const now = new Date();
  const dosTime =
    ((now.getHours() & 0x1f) << 11) |
    ((now.getMinutes() & 0x3f) << 5) |
    ((now.getSeconds() >> 1) & 0x1f);
  const dosDate =
    (((Math.max(1980, now.getFullYear()) - 1980) & 0x7f) << 9) |
    (((now.getMonth() + 1) & 0x0f) << 5) |
    (now.getDate() & 0x1f);

  for (const entry of entries) {
    const nameBuf = Buffer.from(entry.name.replace(/\\/g, '/'), 'utf8');
    const uncompressed = entry.data;
    const compressed = zlib.deflateRawSync(uncompressed, { level: 6 });
    const useStore = compressed.length >= uncompressed.length;
    const payload = useStore ? uncompressed : compressed;
    const method = useStore ? 0 : 8;
    const crc = crc32(uncompressed);

    const localHeader = Buffer.alloc(30);
    localHeader.writeUInt32LE(0x04034b50, 0);
    localHeader.writeUInt16LE(20, 4);
    localHeader.writeUInt16LE(0x0800, 6);
    localHeader.writeUInt16LE(method, 8);
    localHeader.writeUInt16LE(dosTime, 10);
    localHeader.writeUInt16LE(dosDate, 12);
    localHeader.writeUInt32LE(crc, 14);
    localHeader.writeUInt32LE(payload.length, 18);
    localHeader.writeUInt32LE(uncompressed.length, 22);
    localHeader.writeUInt16LE(nameBuf.length, 26);
    localHeader.writeUInt16LE(0, 28);

    localParts.push(localHeader, nameBuf, payload);

    const centralHeader = Buffer.alloc(46);
    centralHeader.writeUInt32LE(0x02014b50, 0);
    centralHeader.writeUInt16LE(20, 4);
    centralHeader.writeUInt16LE(20, 6);
    centralHeader.writeUInt16LE(0x0800, 8);
    centralHeader.writeUInt16LE(method, 10);
    centralHeader.writeUInt16LE(dosTime, 12);
    centralHeader.writeUInt16LE(dosDate, 14);
    centralHeader.writeUInt32LE(crc, 16);
    centralHeader.writeUInt32LE(payload.length, 20);
    centralHeader.writeUInt32LE(uncompressed.length, 24);
    centralHeader.writeUInt16LE(nameBuf.length, 28);
    centralHeader.writeUInt16LE(0, 30);
    centralHeader.writeUInt16LE(0, 32);
    centralHeader.writeUInt16LE(0, 34);
    centralHeader.writeUInt16LE(0, 36);
    centralHeader.writeUInt32LE(0, 38);
    centralHeader.writeUInt32LE(offset, 42);

    centralParts.push(centralHeader, nameBuf);
    offset += localHeader.length + nameBuf.length + payload.length;
  }

  const centralDirBuf = Buffer.concat(centralParts);
  const endRecord = Buffer.alloc(22);
  endRecord.writeUInt32LE(0x06054b50, 0);
  endRecord.writeUInt16LE(0, 4);
  endRecord.writeUInt16LE(0, 6);
  endRecord.writeUInt16LE(entries.length, 8);
  endRecord.writeUInt16LE(entries.length, 10);
  endRecord.writeUInt32LE(centralDirBuf.length, 12);
  endRecord.writeUInt32LE(offset, 16);
  endRecord.writeUInt16LE(0, 20);

  return Buffer.concat([...localParts, centralDirBuf, endRecord]);
}

function sqlLiteral(val: unknown): string {
  if (val === null || val === undefined) return 'NULL';
  if (typeof val === 'number') return Number.isFinite(val) ? String(val) : 'NULL';
  if (typeof val === 'boolean') return val ? '1' : '0';
  const s = String(val)
    .replace(/\\/g, '\\\\')
    .replace(/'/g, "\\'")
    .replace(/\n/g, '\\n')
    .replace(/\r/g, '\\r');
  return `'${s}'`;
}

function sqliteLiteral(val: unknown): string {
  if (val === null || val === undefined) return 'NULL';
  if (typeof val === 'number') return Number.isFinite(val) ? String(val) : 'NULL';
  if (typeof val === 'boolean') return val ? '1' : '0';
  const s = String(val).replace(/'/g, "''");
  return `'${s}'`;
}

export async function checkpointDatabase(): Promise<string | null> {
  const raw = await getRawSqliteDb();
  if (!raw) return null;
  raw.exec('PRAGMA wal_checkpoint(TRUNCATE);');
  return path.join(process.cwd(), 'data', 'ethiomarket.db');
}

const ORDERED_EXPORT_TABLES = [
  'users',
  'addresses',
  'shops',
  'products',
  'product_bulk_discounts',
  'cart_items',
  'wishlist',
  'orders',
  'order_items',
  'deliveries',
  'delivery_reports',
  'delivery_events',
  'notifications',
  'platform_settings',
  'seller_payouts',
  'sms_logs',
  'rfqs',
  'rfq_quotes',
  'supplier_inquiries',
  'inquiry_messages',
  'bypass_reports',
  'telegram_logs',
  'payment_audit_logs',
  'service_requests',
  'misa_teams',
  'misa_team_members',
  'misa_wallet_transactions',
  'misa_orders',
  'delalaw_houses',
  'delalaw_house_inquiries',
  'delalaw_helpers',
  'delalaw_hire_requests',
];

export async function generateMySqlDump(): Promise<string> {
  await checkpointDatabase();
  const lines: string[] = [
    '-- iSaw market MySQL 8.0 Database Export (Aiven MySQL Ready)',
    `-- Exported at: ${new Date().toISOString()}`,
    'SET NAMES utf8mb4;',
    'SET FOREIGN_KEY_CHECKS = 0;',
    '',
  ];

  for (const stmt of MYSQL_SCHEMA_STATEMENTS) {
    lines.push(`${stmt};`);
    lines.push('');
  }

  for (const table of ORDERED_EXPORT_TABLES) {
    const rows = await db.all<Record<string, unknown>>(`SELECT * FROM \`${table}\``);
    if (rows.length === 0) continue;
    lines.push(`-- Data for table \`${table}\``);
    lines.push(`DELETE FROM \`${table}\`;`);
    for (const row of rows) {
      const cols = Object.keys(row);
      const vals = cols.map((c) => sqlLiteral(row[c]));
      lines.push(
        `INSERT INTO \`${table}\` (${cols.map((c) => `\`${c}\``).join(', ')}) VALUES (${vals.join(', ')});`
      );
    }
    lines.push('');
  }

  lines.push('SET FOREIGN_KEY_CHECKS = 1;');
  return lines.join('\n');
}

export async function generateSqlDump(): Promise<string> {
  if (db.dialect === 'mysql') {
    return generateMySqlDump();
  }
  await checkpointDatabase();
  const lines: string[] = [
    '-- iSaw market SQLite Database Export',
    `-- Exported at: ${new Date().toISOString()}`,
    'PRAGMA foreign_keys = OFF;',
    'BEGIN TRANSACTION;',
    '',
  ];

  const tables = await db.all<{ name: string; sql: string }>(
    `SELECT name, sql FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY rowid ASC`
  );

  for (const t of tables) {
    lines.push(`DROP TABLE IF EXISTS "${t.name}";`);
    lines.push(`${t.sql};`);
    const rows = await db.all<Record<string, unknown>>(`SELECT * FROM "${t.name}"`);
    for (const row of rows) {
      const cols = Object.keys(row);
      const vals = cols.map((c) => sqliteLiteral(row[c]));
      lines.push(
        `INSERT INTO "${t.name}" (${cols.map((c) => `"${c}"`).join(', ')}) VALUES (${vals.join(', ')});`
      );
    }
    lines.push('');
  }

  lines.push('COMMIT;');
  lines.push('PRAGMA foreign_keys = ON;');
  return lines.join('\n');
}

function collectFilesRecursively(
  dirPath: string,
  basePrefix: string,
  entries: ZipEntry[],
  filterFn?: (filePath: string) => boolean
) {
  if (!fs.existsSync(dirPath)) return;
  const items = fs.readdirSync(dirPath, { withFileTypes: true });
  for (const item of items) {
    const full = path.join(dirPath, item.name);
    const rel = `${basePrefix}/${item.name}`;
    if (item.isDirectory()) {
      collectFilesRecursively(full, rel, entries, filterFn);
    } else if (!filterFn || filterFn(full)) {
      entries.push({ name: rel, data: fs.readFileSync(full) });
    }
  }
}

export async function buildOfflineProjectZip(): Promise<Buffer> {
  const root = process.cwd();
  const dbFile = await checkpointDatabase();
  const sqlDump = await generateSqlDump();
  const mysqlDump = await generateMySqlDump();
  const entries: ZipEntry[] = [];

  const rootFiles = [
    'package.json',
    'tsconfig.json',
    'vite.config.ts',
    'index.html',
    'metadata.json',
    '.env.example',
    'server.ts',
    'README.md',
    'start-offline.bat',
    'start-offline.sh',
  ];

  for (const file of rootFiles) {
    const full = path.join(root, file);
    if (fs.existsSync(full)) {
      entries.push({ name: `ethiomarket/${file}`, data: fs.readFileSync(full) });
    }
  }

  collectFilesRecursively(path.join(root, 'src'), 'ethiomarket/src', entries);
  collectFilesRecursively(path.join(root, 'server'), 'ethiomarket/server', entries);
  collectFilesRecursively(path.join(root, 'public', 'uploads'), 'ethiomarket/public/uploads', entries);
  collectFilesRecursively(
    path.join(root, 'public', 'assets', 'aistudio'),
    'ethiomarket/public/assets/aistudio',
    entries,
    (filePath) => /\.(webp|png|jpg|jpeg|svg)$/i.test(filePath)
  );

  if (dbFile && fs.existsSync(dbFile)) {
    entries.push({ name: 'ethiomarket/data/ethiomarket.db', data: fs.readFileSync(dbFile) });
  }
  entries.push({
    name: 'ethiomarket/data/ethiomarket.sql',
    data: Buffer.from(sqlDump, 'utf8'),
  });
  entries.push({
    name: 'ethiomarket/data/ethiomarket.mysql.sql',
    data: Buffer.from(mysqlDump, 'utf8'),
  });

  return createZipBuffer(entries);
}

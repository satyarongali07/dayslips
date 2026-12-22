import crypto from "node:crypto";
import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import type { DatabaseSync } from "node:sqlite";
import pg from "pg";
import type { ChallengeRecord } from "./challenges";
import {
  GRID_PRESETS,
  type ChallengeMode,
  type HandwritingFontId,
  type MeasurementType,
  type WidgetKind,
  type WidgetPeriod,
  type WidgetSize,
  type WidgetThemeId,
} from "./palette";

export interface UserRow {
  id: string;
  name: string;
  email: string;
  password_hash: string;
  city: string;
  timezone: string;
  goals: string;
  slip_title: string;
  sound_enabled: number;
  handwriting_font: HandwritingFontId;
  created_at: string;
}

export interface GridRow {
  id: string;
  user_id: string;
  name: string;
  description: string;
  icon: string;
  year: number;
  shape: "square" | "round";
  measurement_type: MeasurementType;
  unit: string;
  daily_target: number | null;
  reminder_time: string;
  is_active: number;
  is_public: number;
  share_slug: string;
  sort_order: number;
  created_at: string;
}

export interface GridLegendRow {
  id: string;
  grid_id: string;
  label: string;
  color: string;
  sort_order: number;
}

export interface GridEntryRow {
  grid_id: string;
  date: string;
  legend_id: string;
  note: string;
  value: number | null;
  updated_at: string;
}

export interface GridWithDetails extends GridRow {
  legend: GridLegendRow[];
  entries: GridEntryRow[];
}

export interface SlipRow {
  id: string;
  user_id: string;
  date: string;
  number: number;
  weather: string;
  quote: string;
  book: string;
  author: string;
  for_text: string;
  prompt: string;
  journal_answer: string;
  created_at: string;
}

export interface WidgetRow {
  id: string;
  user_id: string;
  name: string;
  kind: WidgetKind;
  period: WidgetPeriod;
  grid_id: string | null;
  theme: WidgetThemeId;
  size: WidgetSize;
  token: string;
  created_at: string;
}

export interface DesktopTokenRow {
  id: string;
  user_id: string;
  device_name: string;
  token_hash: string;
  last_used_at: string;
  expires_at: string | null;
  created_at: string;
}

export type ShareLinkKind = "grid" | "challenge" | "receipt";

export interface ShareLinkRow {
  id: string;
  user_id: string;
  kind: ShareLinkKind;
  target_id: string;
  share_slug: string;
  include_notes: number;
  revoked: number;
  created_at: string;
}

export type DatabaseDriver = "cockroachdb" | "sqlite";

const g = globalThis as unknown as {
  __dayslipDb?: DatabaseSync;
  __dayslipPgPool?: pg.Pool;
  __dayslipPgUrl?: string;
  __dayslipPgInitPromise?: Promise<void>;
};

export function getDatabaseDriver(): DatabaseDriver {
  return process.env.DATABASE_URL?.trim() ? "cockroachdb" : "sqlite";
}

/**
 * Translates SQLite-style positional `?` placeholders outside single-quoted
 * string literals into PostgreSQL / CockroachDB `$1, $2, ...` placeholders.
 */
export function toPgSql(sql: string): string {
  let out = "";
  let idx = 0;
  let inSingle = false;
  for (let i = 0; i < sql.length; i++) {
    const ch = sql[i];
    if (ch === "'") {
      out += ch;
      if (inSingle && sql[i + 1] === "'") {
        out += "'";
        i += 1;
      } else {
        inSingle = !inSingle;
      }
    } else if (ch === "?" && !inSingle) {
      idx += 1;
      out += `$${idx}`;
    } else {
      out += ch;
    }
  }
  return out;
}

function addColumnIfMissing(
  db: DatabaseSync,
  table: string,
  column: string,
  definition: string
) {
  const cols = db.prepare(`PRAGMA table_info(${table})`).all() as { name: string }[];
  if (!cols.some((c) => c.name === column)) {
    db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
  }
}

function recordMigrationSqlite(db: DatabaseSync, version: string) {
  const exists = db
    .prepare("SELECT version FROM schema_migrations WHERE version = ?")
    .get(version);
  if (!exists) {
    db.prepare("INSERT INTO schema_migrations (version, applied_at) VALUES (?, ?)").run(
      version,
      new Date().toISOString()
    );
  }
}

function initSqliteSchema(db: DatabaseSync) {
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS schema_migrations (
      version TEXT PRIMARY KEY,
      applied_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      city TEXT NOT NULL DEFAULT '',
      timezone TEXT NOT NULL DEFAULT 'UTC',
      goals TEXT NOT NULL DEFAULT '',
      slip_title TEXT NOT NULL DEFAULT 'THE DAILY ISSUE',
      sound_enabled INTEGER NOT NULL DEFAULT 1,
      handwriting_font TEXT NOT NULL DEFAULT 'amatic_pompiere',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS grids (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      icon TEXT NOT NULL DEFAULT 'sparkles',
      year INTEGER NOT NULL,
      shape TEXT NOT NULL DEFAULT 'square',
      measurement_type TEXT NOT NULL DEFAULT 'completion',
      unit TEXT NOT NULL DEFAULT '',
      daily_target REAL,
      reminder_time TEXT NOT NULL DEFAULT '',
      is_active INTEGER NOT NULL DEFAULT 1,
      is_public INTEGER NOT NULL DEFAULT 0,
      share_slug TEXT UNIQUE NOT NULL,
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS grid_legend (
      id TEXT PRIMARY KEY,
      grid_id TEXT NOT NULL REFERENCES grids(id) ON DELETE CASCADE,
      label TEXT NOT NULL,
      color TEXT NOT NULL,
      sort_order INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS grid_entries (
      grid_id TEXT NOT NULL REFERENCES grids(id) ON DELETE CASCADE,
      date TEXT NOT NULL,
      legend_id TEXT NOT NULL REFERENCES grid_legend(id) ON DELETE CASCADE,
      note TEXT NOT NULL DEFAULT '',
      value REAL,
      updated_at TEXT NOT NULL,
      PRIMARY KEY (grid_id, date)
    );

    CREATE TABLE IF NOT EXISTS slips (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      date TEXT NOT NULL,
      number INTEGER NOT NULL,
      weather TEXT NOT NULL DEFAULT '',
      quote TEXT NOT NULL,
      book TEXT NOT NULL,
      author TEXT NOT NULL,
      for_text TEXT NOT NULL,
      prompt TEXT NOT NULL,
      journal_answer TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      UNIQUE(user_id, date)
    );

    CREATE TABLE IF NOT EXISTS widgets (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      kind TEXT NOT NULL,
      period TEXT NOT NULL DEFAULT 'week',
      grid_id TEXT REFERENCES grids(id) ON DELETE SET NULL,
      theme TEXT NOT NULL DEFAULT 'library_card',
      size TEXT NOT NULL DEFAULT 'md',
      token TEXT UNIQUE NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS challenges (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      start_date TEXT NOT NULL,
      end_date TEXT NOT NULL,
      target_value REAL NOT NULL,
      unit TEXT NOT NULL DEFAULT 'days',
      mode TEXT NOT NULL DEFAULT 'days',
      grid_id TEXT REFERENCES grids(id) ON DELETE SET NULL,
      is_public INTEGER NOT NULL DEFAULT 0,
      share_slug TEXT UNIQUE NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS desktop_tokens (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      device_name TEXT NOT NULL DEFAULT 'Windows Desktop',
      token_hash TEXT UNIQUE NOT NULL,
      last_used_at TEXT NOT NULL,
      expires_at TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS desktop_idempotency (
      idempotency_key TEXT NOT NULL,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      created_at TEXT NOT NULL,
      PRIMARY KEY (idempotency_key, user_id)
    );

    CREATE TABLE IF NOT EXISTS share_links (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      kind TEXT NOT NULL,
      target_id TEXT NOT NULL,
      share_slug TEXT UNIQUE NOT NULL,
      include_notes INTEGER NOT NULL DEFAULT 0,
      revoked INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );
  `);

  addColumnIfMissing(db, "users", "handwriting_font", "TEXT NOT NULL DEFAULT 'amatic_pompiere'");
  recordMigrationSqlite(db, "001_user_handwriting_font");

  addColumnIfMissing(db, "grids", "description", "TEXT NOT NULL DEFAULT ''");
  addColumnIfMissing(db, "grids", "icon", "TEXT NOT NULL DEFAULT 'sparkles'");
  addColumnIfMissing(db, "grids", "measurement_type", "TEXT NOT NULL DEFAULT 'completion'");
  addColumnIfMissing(db, "grids", "unit", "TEXT NOT NULL DEFAULT ''");
  addColumnIfMissing(db, "grids", "daily_target", "REAL");
  addColumnIfMissing(db, "grids", "reminder_time", "TEXT NOT NULL DEFAULT ''");
  addColumnIfMissing(db, "grids", "is_active", "INTEGER NOT NULL DEFAULT 1");
  addColumnIfMissing(db, "grid_entries", "value", "REAL");
  recordMigrationSqlite(db, "002_habit_measurements_challenges_desktop");

  addColumnIfMissing(db, "desktop_tokens", "expires_at", "TEXT");
  recordMigrationSqlite(db, "003_desktop_idempotency_and_expiry");
}

const COCKROACH_SCHEMA_SQL = `
  CREATE TABLE IF NOT EXISTS schema_migrations (
    version TEXT PRIMARY KEY,
    applied_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    email TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    city TEXT NOT NULL DEFAULT '',
    timezone TEXT NOT NULL DEFAULT 'UTC',
    goals TEXT NOT NULL DEFAULT '',
    slip_title TEXT NOT NULL DEFAULT 'THE DAILY ISSUE',
    sound_enabled INT4 NOT NULL DEFAULT 1,
    handwriting_font TEXT NOT NULL DEFAULT 'amatic_pompiere',
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS grids (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    icon TEXT NOT NULL DEFAULT 'sparkles',
    year INT4 NOT NULL,
    shape TEXT NOT NULL DEFAULT 'square',
    measurement_type TEXT NOT NULL DEFAULT 'completion',
    unit TEXT NOT NULL DEFAULT '',
    daily_target DOUBLE PRECISION,
    reminder_time TEXT NOT NULL DEFAULT '',
    is_active INT4 NOT NULL DEFAULT 1,
    is_public INT4 NOT NULL DEFAULT 0,
    share_slug TEXT UNIQUE NOT NULL,
    sort_order INT4 NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS grid_legend (
    id TEXT PRIMARY KEY,
    grid_id TEXT NOT NULL REFERENCES grids(id) ON DELETE CASCADE,
    label TEXT NOT NULL,
    color TEXT NOT NULL,
    sort_order INT4 NOT NULL DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS grid_entries (
    grid_id TEXT NOT NULL REFERENCES grids(id) ON DELETE CASCADE,
    date TEXT NOT NULL,
    legend_id TEXT NOT NULL REFERENCES grid_legend(id) ON DELETE CASCADE,
    note TEXT NOT NULL DEFAULT '',
    value DOUBLE PRECISION,
    updated_at TEXT NOT NULL,
    PRIMARY KEY (grid_id, date)
  );

  CREATE TABLE IF NOT EXISTS slips (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    date TEXT NOT NULL,
    number INT4 NOT NULL,
    weather TEXT NOT NULL DEFAULT '',
    quote TEXT NOT NULL,
    book TEXT NOT NULL,
    author TEXT NOT NULL,
    for_text TEXT NOT NULL,
    prompt TEXT NOT NULL,
    journal_answer TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL,
    UNIQUE(user_id, date)
  );

  CREATE TABLE IF NOT EXISTS widgets (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    kind TEXT NOT NULL,
    period TEXT NOT NULL DEFAULT 'week',
    grid_id TEXT REFERENCES grids(id) ON DELETE SET NULL,
    theme TEXT NOT NULL DEFAULT 'library_card',
    size TEXT NOT NULL DEFAULT 'md',
    token TEXT UNIQUE NOT NULL,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS challenges (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    start_date TEXT NOT NULL,
    end_date TEXT NOT NULL,
    target_value DOUBLE PRECISION NOT NULL,
    unit TEXT NOT NULL DEFAULT 'days',
    mode TEXT NOT NULL DEFAULT 'days',
    grid_id TEXT REFERENCES grids(id) ON DELETE SET NULL,
    is_public INT4 NOT NULL DEFAULT 0,
    share_slug TEXT UNIQUE NOT NULL,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS desktop_tokens (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    device_name TEXT NOT NULL DEFAULT 'Windows Desktop',
    token_hash TEXT UNIQUE NOT NULL,
    last_used_at TEXT NOT NULL,
    expires_at TEXT,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS desktop_idempotency (
    idempotency_key TEXT NOT NULL,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at TEXT NOT NULL,
    PRIMARY KEY (idempotency_key, user_id)
  );

  CREATE TABLE IF NOT EXISTS share_links (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    kind TEXT NOT NULL,
    target_id TEXT NOT NULL,
    share_slug TEXT UNIQUE NOT NULL,
    include_notes INT4 NOT NULL DEFAULT 0,
    revoked INT4 NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL
  );

  ALTER TABLE users ADD COLUMN IF NOT EXISTS handwriting_font TEXT NOT NULL DEFAULT 'amatic_pompiere';
  ALTER TABLE grids ADD COLUMN IF NOT EXISTS description TEXT NOT NULL DEFAULT '';
  ALTER TABLE grids ADD COLUMN IF NOT EXISTS icon TEXT NOT NULL DEFAULT 'sparkles';
  ALTER TABLE grids ADD COLUMN IF NOT EXISTS measurement_type TEXT NOT NULL DEFAULT 'completion';
  ALTER TABLE grids ADD COLUMN IF NOT EXISTS unit TEXT NOT NULL DEFAULT '';
  ALTER TABLE grids ADD COLUMN IF NOT EXISTS daily_target DOUBLE PRECISION;
  ALTER TABLE grids ADD COLUMN IF NOT EXISTS reminder_time TEXT NOT NULL DEFAULT '';
  ALTER TABLE grids ADD COLUMN IF NOT EXISTS is_active INT4 NOT NULL DEFAULT 1;
  ALTER TABLE grid_entries ADD COLUMN IF NOT EXISTS value DOUBLE PRECISION;
  ALTER TABLE desktop_tokens ADD COLUMN IF NOT EXISTS expires_at TEXT;

  INSERT INTO schema_migrations (version, applied_at) VALUES
    ('001_user_handwriting_font', NOW()::TEXT),
    ('002_habit_measurements_challenges_desktop', NOW()::TEXT),
    ('003_desktop_idempotency_and_expiry', NOW()::TEXT)
  ON CONFLICT (version) DO NOTHING;
`;

function getSqliteDb(): DatabaseSync {
  if (!g.__dayslipDb) {
    const req = createRequire(import.meta.url);
    const { DatabaseSync: SqliteDatabaseSync } = req("node:sqlite") as {
      DatabaseSync: new (filePath: string) => DatabaseSync;
    };
    const dbDir = process.env.DAYSLIP_DATA_DIR || path.join(process.cwd(), "data");
    fs.mkdirSync(dbDir, { recursive: true });
    const dbPath = path.join(dbDir, "dayslip.db");
    const db = new SqliteDatabaseSync(dbPath);
    initSqliteSchema(db);
    g.__dayslipDb = db;
  }
  return g.__dayslipDb;
}

async function getPgPool(): Promise<pg.Pool> {
  const url = process.env.DATABASE_URL?.trim();
  if (!url) throw new Error("DATABASE_URL is not configured.");

  if (g.__dayslipPgPool && g.__dayslipPgUrl !== url) {
    await g.__dayslipPgPool.end().catch(() => {});
    delete g.__dayslipPgPool;
    delete g.__dayslipPgInitPromise;
  }

  if (!g.__dayslipPgPool) {
    const useSsl = url.includes("cockroachlabs.cloud") || url.includes("sslmode=");
    const rejectUnauthorized = process.env.DATABASE_SSL_REJECT_UNAUTHORIZED !== "false";
    g.__dayslipPgPool = new pg.Pool({
      connectionString: url,
      max: 10,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 10_000,
      ssl: useSsl ? { rejectUnauthorized } : undefined,
    });
    g.__dayslipPgUrl = url;
  }

  if (!g.__dayslipPgInitPromise) {
    g.__dayslipPgInitPromise = g.__dayslipPgPool.query(COCKROACH_SCHEMA_SQL).then(() => {});
  }
  try {
    await g.__dayslipPgInitPromise;
  } catch (err) {
    delete g.__dayslipPgInitPromise;
    throw err;
  }

  return g.__dayslipPgPool;
}

export async function initDb(): Promise<void> {
  if (getDatabaseDriver() === "cockroachdb") {
    await getPgPool();
  } else {
    getSqliteDb();
  }
}

/** Kept for backward compatibility in SQLite-only scripts/tests. */
export function getDb(): DatabaseSync {
  return getSqliteDb();
}

export async function closeDb(): Promise<void> {
  if (g.__dayslipDb) {
    try {
      g.__dayslipDb.close();
    } catch {}
    delete g.__dayslipDb;
  }
  if (g.__dayslipPgPool) {
    await g.__dayslipPgPool.end().catch(() => {});
    delete g.__dayslipPgPool;
    delete g.__dayslipPgUrl;
    delete g.__dayslipPgInitPromise;
  }
}

type SqlParam = string | number | null;

// Node 24 node:sqlite returns null-prototype row objects, which React Server
// Components reject when serialized to Client Components.
function toPlain<T>(row: unknown): T {
  return Object.assign({}, row) as T;
}

function toPlainList<T>(rows: unknown[]): T[] {
  return rows.map((r) => Object.assign({}, r) as T);
}

async function queryOne<T>(sql: string, params: SqlParam[] = []): Promise<T | null> {
  if (getDatabaseDriver() === "cockroachdb") {
    const pool = await getPgPool();
    const res = await pool.query(toPgSql(sql), params);
    return res.rows[0] ? toPlain<T>(res.rows[0]) : null;
  }
  const db = getSqliteDb();
  const row = db.prepare(sql).get(...params);
  return row ? toPlain<T>(row) : null;
}

async function queryAll<T>(sql: string, params: SqlParam[] = []): Promise<T[]> {
  if (getDatabaseDriver() === "cockroachdb") {
    const pool = await getPgPool();
    const res = await pool.query(toPgSql(sql), params);
    return toPlainList<T>(res.rows);
  }
  const db = getSqliteDb();
  const rows = db.prepare(sql).all(...params);
  return toPlainList<T>(rows);
}

async function execRun(sql: string, params: SqlParam[] = []): Promise<number> {
  if (getDatabaseDriver() === "cockroachdb") {
    const pool = await getPgPool();
    const res = await pool.query(toPgSql(sql), params);
    return Number(res.rowCount ?? 0);
  }
  const db = getSqliteDb();
  const res = db.prepare(sql).run(...params);
  return Number(res.changes ?? 0);
}

export function makeId(): string {
  return crypto.randomUUID();
}

export function makeSlug(prefix = "grid"): string {
  const clean =
    prefix
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 18) || "grid";
  return `${clean}-${crypto.randomBytes(4).toString("hex")}`;
}

export function makeToken(): string {
  return crypto.randomBytes(18).toString("base64url");
}

export function hashDesktopToken(rawToken: string): string {
  return crypto.createHash("sha256").update(rawToken).digest("hex");
}

// --- Users ---

export async function createUser(input: {
  name: string;
  email: string;
  passwordHash: string;
  timezone?: string;
}): Promise<UserRow> {
  const id = makeId();
  const now = new Date().toISOString();
  const email = input.email.trim().toLowerCase();
  await execRun(
    `INSERT INTO users (id, name, email, password_hash, city, timezone, goals, slip_title, sound_enabled, handwriting_font, created_at)
     VALUES (?, ?, ?, ?, '', ?, '', 'THE DAILY ISSUE', 1, 'amatic_pompiere', ?)`,
    [id, input.name.trim(), email, input.passwordHash, input.timezone || "UTC", now]
  );

  await seedStarterData(id);
  return (await getUserById(id))!;
}

export async function getUserByEmail(email: string): Promise<UserRow | null> {
  return queryOne<UserRow>("SELECT * FROM users WHERE email = ?", [
    email.trim().toLowerCase(),
  ]);
}

export async function getUserById(id: string): Promise<UserRow | null> {
  return queryOne<UserRow>("SELECT * FROM users WHERE id = ?", [id]);
}

export async function updateUserProfile(
  userId: string,
  patch: Partial<
    Pick<
      UserRow,
      "name" | "city" | "timezone" | "goals" | "slip_title" | "sound_enabled" | "handwriting_font"
    >
  >
): Promise<UserRow | null> {
  const current = await getUserById(userId);
  if (!current) return null;
  await execRun(
    `UPDATE users SET name = ?, city = ?, timezone = ?, goals = ?, slip_title = ?, sound_enabled = ?, handwriting_font = ? WHERE id = ?`,
    [
      patch.name ?? current.name,
      patch.city ?? current.city,
      patch.timezone ?? current.timezone,
      patch.goals ?? current.goals,
      patch.slip_title ?? current.slip_title,
      patch.sound_enabled ?? current.sound_enabled,
      patch.handwriting_font ?? current.handwriting_font ?? "amatic_pompiere",
      userId,
    ]
  );
  return getUserById(userId);
}

// --- Grids ---

export async function seedStarterData(userId: string): Promise<void> {
  const existing = await listGridsByUser(userId);
  if (existing.length > 0) return;

  const year = new Date().getFullYear();
  const moodPreset = GRID_PRESETS[0];
  const codingPreset = GRID_PRESETS[1];

  const moodGrid = await createGrid({
    userId,
    name: moodPreset.name,
    description: moodPreset.description,
    icon: moodPreset.icon,
    year,
    shape: moodPreset.shape,
    measurementType: moodPreset.measurementType,
    unit: moodPreset.unit,
    dailyTarget: moodPreset.dailyTarget,
    legend: moodPreset.legend,
  });

  await createGrid({
    userId,
    name: codingPreset.name,
    description: codingPreset.description,
    icon: codingPreset.icon,
    year,
    shape: codingPreset.shape,
    measurementType: codingPreset.measurementType,
    unit: codingPreset.unit,
    dailyTarget: codingPreset.dailyTarget,
    legend: codingPreset.legend,
  });

  await createWidget({
    userId,
    name: "Daily Result Slip",
    kind: "daily_slip",
    period: "week",
    gridId: moodGrid.id,
    theme: "library_card",
    size: "md",
  });

  await createWidget({
    userId,
    name: "Weekly Sticky Note",
    kind: "period_receipt",
    period: "week",
    gridId: null,
    theme: "sticky_yellow",
    size: "md",
  });
}

export async function createGrid(input: {
  userId: string;
  name: string;
  description?: string;
  icon?: string;
  year: number;
  shape: "square" | "round";
  measurementType?: MeasurementType;
  unit?: string;
  dailyTarget?: number | null;
  reminderTime?: string;
  legend: { label: string; color: string }[];
}): Promise<GridWithDetails> {
  const id = makeId();
  const now = new Date().toISOString();
  const countRow = await queryOne<{ c: number | string }>(
    "SELECT COUNT(*) as c FROM grids WHERE user_id = ?",
    [input.userId]
  );
  const sortOrder = Number(countRow?.c ?? 0);
  const slug = makeSlug(input.name);

  await execRun(
    `INSERT INTO grids (
       id, user_id, name, description, icon, year, shape,
       measurement_type, unit, daily_target, reminder_time, is_active,
       is_public, share_slug, sort_order, created_at
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 0, ?, ?, ?)`,
    [
      id,
      input.userId,
      input.name.trim(),
      (input.description ?? "").trim().slice(0, 160),
      input.icon ?? "sparkles",
      input.year,
      input.shape,
      input.measurementType ?? "completion",
      (input.unit ?? "").trim().slice(0, 16),
      input.dailyTarget ?? null,
      (input.reminderTime ?? "").trim().slice(0, 8),
      slug,
      sortOrder,
      now,
    ]
  );

  for (let idx = 0; idx < input.legend.length; idx++) {
    const item = input.legend[idx];
    await execRun(
      `INSERT INTO grid_legend (id, grid_id, label, color, sort_order) VALUES (?, ?, ?, ?, ?)`,
      [makeId(), id, item.label.trim(), item.color, idx]
    );
  }

  return (await getGridById(id))!;
}

async function hydrateGrid(grid: GridRow): Promise<GridWithDetails> {
  const [legend, entries] = await Promise.all([
    queryAll<GridLegendRow>(
      "SELECT * FROM grid_legend WHERE grid_id = ? ORDER BY sort_order ASC",
      [grid.id]
    ),
    queryAll<GridEntryRow>(
      "SELECT * FROM grid_entries WHERE grid_id = ? ORDER BY date ASC",
      [grid.id]
    ),
  ]);
  return { ...toPlain<GridRow>(grid), legend, entries };
}

export async function listGridsByUser(userId: string): Promise<GridWithDetails[]> {
  const rows = await queryAll<GridRow>(
    "SELECT * FROM grids WHERE user_id = ? ORDER BY sort_order ASC, created_at ASC",
    [userId]
  );
  return Promise.all(rows.map((r) => hydrateGrid(r)));
}

export async function getGridById(gridId: string): Promise<GridWithDetails | null> {
  const row = await queryOne<GridRow>("SELECT * FROM grids WHERE id = ?", [gridId]);
  if (!row) return null;
  return hydrateGrid(row);
}

export async function getPublicGridBySlug(slug: string): Promise<GridWithDetails | null> {
  const row = await queryOne<GridRow>(
    "SELECT * FROM grids WHERE share_slug = ? AND is_public = 1",
    [slug]
  );
  if (!row) return null;
  return hydrateGrid(row);
}

export async function updateGrid(
  gridId: string,
  userId: string,
  patch: {
    name?: string;
    description?: string;
    icon?: string;
    shape?: "square" | "round";
    measurementType?: MeasurementType;
    unit?: string;
    dailyTarget?: number | null;
    reminderTime?: string;
    isActive?: boolean;
    isPublic?: boolean;
    legend?: { id?: string; label: string; color: string }[];
  }
): Promise<GridWithDetails | null> {
  const current = await queryOne<GridRow>(
    "SELECT * FROM grids WHERE id = ? AND user_id = ?",
    [gridId, userId]
  );
  if (!current) return null;

  await execRun(
    `UPDATE grids
     SET name = ?, description = ?, icon = ?, shape = ?,
         measurement_type = ?, unit = ?, daily_target = ?,
         reminder_time = ?, is_active = ?, is_public = ?
     WHERE id = ? AND user_id = ?`,
    [
      patch.name?.trim() ?? current.name,
      patch.description !== undefined
        ? patch.description.trim().slice(0, 160)
        : current.description,
      patch.icon ?? current.icon,
      patch.shape ?? current.shape,
      patch.measurementType ?? current.measurement_type,
      patch.unit !== undefined ? patch.unit.trim().slice(0, 16) : current.unit,
      patch.dailyTarget !== undefined ? patch.dailyTarget : current.daily_target,
      patch.reminderTime !== undefined
        ? patch.reminderTime.trim().slice(0, 8)
        : current.reminder_time,
      patch.isActive !== undefined ? (patch.isActive ? 1 : 0) : current.is_active,
      patch.isPublic !== undefined ? (patch.isPublic ? 1 : 0) : current.is_public,
      gridId,
      userId,
    ]
  );

  if (patch.legend) {
    const existing = await queryAll<{ id: string }>(
      "SELECT id FROM grid_legend WHERE grid_id = ?",
      [gridId]
    );
    const keepIds = new Set(patch.legend.map((l) => l.id).filter(Boolean) as string[]);
    for (const ex of existing) {
      if (!keepIds.has(ex.id)) {
        await execRun("DELETE FROM grid_legend WHERE id = ? AND grid_id = ?", [ex.id, gridId]);
      }
    }
    for (let idx = 0; idx < patch.legend.length; idx++) {
      const item = patch.legend[idx];
      if (item.id && keepIds.has(item.id) && existing.some((e) => e.id === item.id)) {
        await execRun(
          "UPDATE grid_legend SET label = ?, color = ?, sort_order = ? WHERE id = ? AND grid_id = ?",
          [item.label.trim(), item.color, idx, item.id, gridId]
        );
      } else {
        await execRun(
          "INSERT INTO grid_legend (id, grid_id, label, color, sort_order) VALUES (?, ?, ?, ?, ?)",
          [makeId(), gridId, item.label.trim(), item.color, idx]
        );
      }
    }
  }

  return getGridById(gridId);
}

export async function deleteGrid(gridId: string, userId: string): Promise<boolean> {
  const changes = await execRun("DELETE FROM grids WHERE id = ? AND user_id = ?", [
    gridId,
    userId,
  ]);
  return changes > 0;
}

export async function setDayEntry(
  gridId: string,
  userId: string,
  date: string,
  legendId: string,
  note = "",
  value: number | null = null
): Promise<boolean> {
  const owns = await queryOne<{ id: string }>(
    "SELECT id FROM grids WHERE id = ? AND user_id = ?",
    [gridId, userId]
  );
  if (!owns) return false;
  const leg = await queryOne<{ id: string }>(
    "SELECT id FROM grid_legend WHERE id = ? AND grid_id = ?",
    [legendId, gridId]
  );
  if (!leg) return false;

  const cleanVal =
    typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : null;
  const now = new Date().toISOString();
  await execRun(
    `INSERT INTO grid_entries (grid_id, date, legend_id, note, value, updated_at)
     VALUES (?, ?, ?, ?, ?, ?)
     ON CONFLICT(grid_id, date) DO UPDATE SET
       legend_id = excluded.legend_id,
       note = excluded.note,
       value = excluded.value,
       updated_at = excluded.updated_at`,
    [gridId, date, legendId, note.slice(0, 280), cleanVal, now]
  );
  return true;
}

export async function getDayEntry(
  gridId: string,
  date: string
): Promise<GridEntryRow | null> {
  return queryOne<GridEntryRow>(
    "SELECT * FROM grid_entries WHERE grid_id = ? AND date = ?",
    [gridId, date]
  );
}

export type EntryMutationResult =
  | { status: "ok"; entry: GridEntryRow | null }
  | { status: "not_found" }
  | { status: "conflict"; serverEntry: GridEntryRow | null };

export async function setDayEntryChecked(input: {
  gridId: string;
  userId: string;
  date: string;
  legendId: string;
  note?: string;
  value?: number | null;
  baseUpdatedAt?: string | null;
  force?: boolean;
}): Promise<EntryMutationResult> {
  const owns = await queryOne<{ id: string }>(
    "SELECT id FROM grids WHERE id = ? AND user_id = ?",
    [input.gridId, input.userId]
  );
  if (!owns) return { status: "not_found" };
  const leg = await queryOne<{ id: string }>(
    "SELECT id FROM grid_legend WHERE id = ? AND grid_id = ?",
    [input.legendId, input.gridId]
  );
  if (!leg) return { status: "not_found" };

  const existing = await getDayEntry(input.gridId, input.date);
  if (!input.force && input.baseUpdatedAt !== undefined) {
    const serverTs = existing?.updated_at ?? null;
    if (serverTs !== input.baseUpdatedAt && serverTs !== null) {
      return { status: "conflict", serverEntry: existing };
    }
  }

  const cleanVal =
    typeof input.value === "number" && Number.isFinite(input.value) && input.value >= 0
      ? input.value
      : null;
  const now = new Date().toISOString();
  await execRun(
    `INSERT INTO grid_entries (grid_id, date, legend_id, note, value, updated_at)
     VALUES (?, ?, ?, ?, ?, ?)
     ON CONFLICT(grid_id, date) DO UPDATE SET
       legend_id = excluded.legend_id,
       note = excluded.note,
       value = excluded.value,
       updated_at = excluded.updated_at`,
    [input.gridId, input.date, input.legendId, (input.note ?? "").slice(0, 280), cleanVal, now]
  );
  return { status: "ok", entry: await getDayEntry(input.gridId, input.date) };
}

export async function clearDayEntryChecked(input: {
  gridId: string;
  userId: string;
  date: string;
  baseUpdatedAt?: string | null;
  force?: boolean;
}): Promise<EntryMutationResult> {
  const owns = await queryOne<{ id: string }>(
    "SELECT id FROM grids WHERE id = ? AND user_id = ?",
    [input.gridId, input.userId]
  );
  if (!owns) return { status: "not_found" };

  const existing = await getDayEntry(input.gridId, input.date);
  if (!input.force && input.baseUpdatedAt !== undefined) {
    const serverTs = existing?.updated_at ?? null;
    if (serverTs !== input.baseUpdatedAt && serverTs !== null) {
      return { status: "conflict", serverEntry: existing };
    }
  }

  await execRun("DELETE FROM grid_entries WHERE grid_id = ? AND date = ?", [
    input.gridId,
    input.date,
  ]);
  return { status: "ok", entry: null };
}

export async function hasIdempotencyKey(userId: string, key: string): Promise<boolean> {
  const row = await queryOne<{ idempotency_key: string }>(
    "SELECT idempotency_key FROM desktop_idempotency WHERE user_id = ? AND idempotency_key = ?",
    [userId, key]
  );
  return Boolean(row);
}

export async function recordIdempotencyKey(userId: string, key: string): Promise<void> {
  await execRun(
    `INSERT INTO desktop_idempotency (idempotency_key, user_id, created_at)
     VALUES (?, ?, ?)
     ON CONFLICT (idempotency_key, user_id) DO NOTHING`,
    [key.slice(0, 128), userId, new Date().toISOString()]
  );
}

export async function clearDayEntry(
  gridId: string,
  userId: string,
  date: string
): Promise<boolean> {
  const owns = await queryOne<{ id: string }>(
    "SELECT id FROM grids WHERE id = ? AND user_id = ?",
    [gridId, userId]
  );
  if (!owns) return false;
  await execRun("DELETE FROM grid_entries WHERE grid_id = ? AND date = ?", [gridId, date]);
  return true;
}

export async function listAllActiveDates(userId: string): Promise<string[]> {
  const rows = await queryAll<{ date: string }>(
    `SELECT DISTINCT ge.date
     FROM grid_entries ge
     JOIN grids g ON g.id = ge.grid_id
     WHERE g.user_id = ?
     ORDER BY ge.date ASC`,
    [userId]
  );
  return rows.map((r) => r.date);
}

// --- Challenges ---

export async function createChallenge(input: {
  userId: string;
  name: string;
  description?: string;
  startDate: string;
  endDate: string;
  targetValue: number;
  unit?: string;
  mode: ChallengeMode;
  gridId: string | null;
}): Promise<ChallengeRecord> {
  const id = makeId();
  const slug = makeSlug("challenge");
  const now = new Date().toISOString();
  await execRun(
    `INSERT INTO challenges (
       id, user_id, name, description, start_date, end_date,
       target_value, unit, mode, grid_id, is_public, share_slug, created_at
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)`,
    [
      id,
      input.userId,
      input.name.trim().slice(0, 64),
      (input.description ?? "").trim().slice(0, 200),
      input.startDate,
      input.endDate,
      Math.max(1, input.targetValue),
      (input.unit ?? "days").trim().slice(0, 16) || "days",
      input.mode,
      input.gridId,
      slug,
      now,
    ]
  );
  return (await getChallengeById(id, input.userId))!;
}

export async function getChallengeById(
  id: string,
  userId: string
): Promise<ChallengeRecord | null> {
  return queryOne<ChallengeRecord>(
    "SELECT * FROM challenges WHERE id = ? AND user_id = ?",
    [id, userId]
  );
}

export async function getPublicChallengeBySlug(
  slug: string
): Promise<ChallengeRecord | null> {
  return queryOne<ChallengeRecord>(
    "SELECT * FROM challenges WHERE share_slug = ? AND is_public = 1",
    [slug]
  );
}

export async function listChallengesByUser(userId: string): Promise<ChallengeRecord[]> {
  return queryAll<ChallengeRecord>(
    "SELECT * FROM challenges WHERE user_id = ? ORDER BY created_at DESC",
    [userId]
  );
}

export async function updateChallengePublic(
  id: string,
  userId: string,
  isPublic: boolean
): Promise<ChallengeRecord | null> {
  const changes = await execRun(
    "UPDATE challenges SET is_public = ? WHERE id = ? AND user_id = ?",
    [isPublic ? 1 : 0, id, userId]
  );
  if (changes === 0) return null;
  return getChallengeById(id, userId);
}

export async function deleteChallenge(id: string, userId: string): Promise<boolean> {
  const changes = await execRun("DELETE FROM challenges WHERE id = ? AND user_id = ?", [
    id,
    userId,
  ]);
  return changes > 0;
}

// --- Slips ---

export async function getSlipByDate(
  userId: string,
  date: string
): Promise<SlipRow | null> {
  return queryOne<SlipRow>("SELECT * FROM slips WHERE user_id = ? AND date = ?", [
    userId,
    date,
  ]);
}

export async function listRecentSlipAuthors(
  userId: string,
  limit = 5
): Promise<string[]> {
  const rows = await queryAll<{ author: string }>(
    "SELECT author FROM slips WHERE user_id = ? ORDER BY date DESC LIMIT ?",
    [userId, limit]
  );
  return rows.map((r) => r.author);
}

export async function getNextSlipNumber(userId: string): Promise<number> {
  const row = await queryOne<{ m: number | string | null }>(
    "SELECT MAX(number) as m FROM slips WHERE user_id = ?",
    [userId]
  );
  return Number(row?.m ?? 0) + 1;
}

export async function upsertSlip(input: {
  userId: string;
  date: string;
  number: number;
  weather: string;
  quote: string;
  book: string;
  author: string;
  forText: string;
  prompt: string;
}): Promise<SlipRow> {
  const existing = await getSlipByDate(input.userId, input.date);
  if (existing) {
    if (input.weather && !existing.weather) {
      await execRun("UPDATE slips SET weather = ? WHERE id = ?", [
        input.weather,
        existing.id,
      ]);
      return (await getSlipByDate(input.userId, input.date))!;
    }
    return existing;
  }
  const id = makeId();
  const now = new Date().toISOString();
  await execRun(
    `INSERT INTO slips (id, user_id, date, number, weather, quote, book, author, for_text, prompt, journal_answer, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, '', ?)`,
    [
      id,
      input.userId,
      input.date,
      input.number,
      input.weather,
      input.quote,
      input.book,
      input.author,
      input.forText,
      input.prompt,
      now,
    ]
  );
  return (await getSlipByDate(input.userId, input.date))!;
}

export async function saveSlipJournalAnswer(
  userId: string,
  date: string,
  answer: string
): Promise<boolean> {
  const changes = await execRun(
    "UPDATE slips SET journal_answer = ? WHERE user_id = ? AND date = ?",
    [answer.slice(0, 600), userId, date]
  );
  return changes > 0;
}

// --- Widgets ---

export async function createWidget(input: {
  userId: string;
  name: string;
  kind: WidgetKind;
  period: WidgetPeriod;
  gridId: string | null;
  theme: WidgetThemeId;
  size: WidgetSize;
}): Promise<WidgetRow> {
  const id = makeId();
  const token = makeToken();
  const now = new Date().toISOString();
  await execRun(
    `INSERT INTO widgets (id, user_id, name, kind, period, grid_id, theme, size, token, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      input.userId,
      input.name.trim(),
      input.kind,
      input.period,
      input.gridId,
      input.theme,
      input.size,
      token,
      now,
    ]
  );
  return (await getWidgetByToken(token))!;
}

export async function listWidgetsByUser(userId: string): Promise<WidgetRow[]> {
  return queryAll<WidgetRow>(
    "SELECT * FROM widgets WHERE user_id = ? ORDER BY created_at DESC",
    [userId]
  );
}

export async function getWidgetByToken(token: string): Promise<WidgetRow | null> {
  return queryOne<WidgetRow>("SELECT * FROM widgets WHERE token = ?", [token]);
}

export async function deleteWidget(
  widgetId: string,
  userId: string
): Promise<boolean> {
  const changes = await execRun("DELETE FROM widgets WHERE id = ? AND user_id = ?", [
    widgetId,
    userId,
  ]);
  return changes > 0;
}

// --- Desktop Bearer Tokens ---

export async function createDesktopToken(
  userId: string,
  deviceName = "Windows Desktop",
  ttlDays = 90
): Promise<{
  id: string;
  token: string;
  expiresAt: string;
}> {
  const id = makeId();
  const rawToken = `ds_${crypto.randomBytes(24).toString("base64url")}`;
  const tokenHash = hashDesktopToken(rawToken);
  const nowDate = new Date();
  const now = nowDate.toISOString();
  const expiresAt = new Date(nowDate.getTime() + ttlDays * 86_400_000).toISOString();
  await execRun(
    `INSERT INTO desktop_tokens (id, user_id, device_name, token_hash, last_used_at, expires_at, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      userId,
      deviceName.trim().slice(0, 64) || "Windows Desktop",
      tokenHash,
      now,
      expiresAt,
      now,
    ]
  );
  return { id, token: rawToken, expiresAt };
}

export async function verifyDesktopToken(rawToken: string): Promise<UserRow | null> {
  if (!rawToken || !rawToken.startsWith("ds_")) return null;
  const tokenHash = hashDesktopToken(rawToken);
  const row = await queryOne<DesktopTokenRow>(
    "SELECT * FROM desktop_tokens WHERE token_hash = ?",
    [tokenHash]
  );
  if (!row) return null;
  const now = new Date().toISOString();
  if (row.expires_at && row.expires_at < now) {
    return null;
  }
  await execRun("UPDATE desktop_tokens SET last_used_at = ? WHERE id = ?", [now, row.id]);
  return getUserById(row.user_id);
}

export async function revokeDesktopTokenByRaw(rawToken: string): Promise<boolean> {
  if (!rawToken || !rawToken.startsWith("ds_")) return false;
  const tokenHash = hashDesktopToken(rawToken);
  const changes = await execRun("DELETE FROM desktop_tokens WHERE token_hash = ?", [
    tokenHash,
  ]);
  return changes > 0;
}

export async function listDesktopTokens(userId: string): Promise<DesktopTokenRow[]> {
  return queryAll<DesktopTokenRow>(
    "SELECT * FROM desktop_tokens WHERE user_id = ? ORDER BY created_at DESC",
    [userId]
  );
}

export async function revokeDesktopToken(
  id: string,
  userId: string
): Promise<boolean> {
  const changes = await execRun(
    "DELETE FROM desktop_tokens WHERE id = ? AND user_id = ?",
    [id, userId]
  );
  return changes > 0;
}

// --- Revocable Share Links ---

export async function createShareLink(input: {
  userId: string;
  kind: ShareLinkKind;
  targetId: string;
  includeNotes?: boolean;
}): Promise<ShareLinkRow> {
  const existing = await queryOne<ShareLinkRow>(
    "SELECT * FROM share_links WHERE user_id = ? AND kind = ? AND target_id = ? AND revoked = 0",
    [input.userId, input.kind, input.targetId]
  );
  if (existing) return existing;

  const id = makeId();
  const shareSlug = makeSlug(input.kind);
  const now = new Date().toISOString();
  await execRun(
    `INSERT INTO share_links (id, user_id, kind, target_id, share_slug, include_notes, revoked, created_at)
     VALUES (?, ?, ?, ?, ?, ?, 0, ?)`,
    [
      id,
      input.userId,
      input.kind,
      input.targetId,
      shareSlug,
      input.includeNotes ? 1 : 0,
      now,
    ]
  );
  return (await getActiveShareLinkBySlug(shareSlug))!;
}

export async function getActiveShareLinkBySlug(
  slug: string
): Promise<ShareLinkRow | null> {
  return queryOne<ShareLinkRow>(
    "SELECT * FROM share_links WHERE share_slug = ? AND revoked = 0",
    [slug]
  );
}

export async function listShareLinksByUser(userId: string): Promise<ShareLinkRow[]> {
  return queryAll<ShareLinkRow>(
    "SELECT * FROM share_links WHERE user_id = ? AND revoked = 0 ORDER BY created_at DESC",
    [userId]
  );
}

export async function revokeShareLink(
  slugOrId: string,
  userId: string
): Promise<boolean> {
  const changes = await execRun(
    "UPDATE share_links SET revoked = 1 WHERE (id = ? OR share_slug = ?) AND user_id = ?",
    [slugOrId, slugOrId, userId]
  );
  return changes > 0;
}

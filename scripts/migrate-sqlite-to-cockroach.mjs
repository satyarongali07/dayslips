import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import pg from "pg";

function loadEnvLocal() {
  const envPath = path.join(process.cwd(), ".env.local");
  if (!fs.existsSync(envPath)) return;
  const lines = fs.readFileSync(envPath, "utf8").split(/\r?\n/);
  for (const raw of lines) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    const eq = line.indexOf("=");
    if (eq <= 0) continue;
    const key = line.slice(0, eq).trim();
    let val = line.slice(eq + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (!(key in process.env)) process.env[key] = val;
  }
}

loadEnvLocal();

const url = process.env.DATABASE_URL?.trim();
if (!url) {
  console.error("ERROR: DATABASE_URL is not set. Add it to .env.local first.");
  process.exit(1);
}

const dbDir = process.env.DAYSLIP_DATA_DIR || path.join(process.cwd(), "data");
const sqlitePath = path.join(dbDir, "dayslip.db");
if (!fs.existsSync(sqlitePath)) {
  console.error(`ERROR: Local SQLite database not found at ${sqlitePath}`);
  process.exit(1);
}

const useSsl = url.includes("cockroachlabs.cloud") || url.includes("sslmode=");
const rejectUnauthorized = process.env.DATABASE_SSL_REJECT_UNAUTHORIZED !== "false";

const TABLE_ORDER = [
  "users",
  "grids",
  "grid_legend",
  "grid_entries",
  "slips",
  "widgets",
  "challenges",
  "desktop_tokens",
  "desktop_idempotency",
  "share_links",
];

const sqlite = new DatabaseSync(sqlitePath);
const client = new pg.Client({
  connectionString: url,
  ssl: useSsl ? { rejectUnauthorized } : undefined,
});

try {
  await client.connect();
  const schemaSql = fs.readFileSync(
    path.join(process.cwd(), "scripts", "cockroachdb-schema.sql"),
    "utf8"
  );
  await client.query(schemaSql);

  for (const table of TABLE_ORDER) {
    let exists = false;
    try {
      const check = sqlite
        .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = ?")
        .get(table);
      exists = Boolean(check);
    } catch {
      exists = false;
    }
    if (!exists) {
      console.log(`SKIP ${table}: table not present in local SQLite`);
      continue;
    }

    const rows = sqlite.prepare(`SELECT * FROM ${table}`).all();
    if (rows.length === 0) {
      console.log(`COPY ${table}: 0 rows`);
      continue;
    }

    let inserted = 0;
    for (const rawRow of rows) {
      const row = Object.assign({}, rawRow);
      const cols = Object.keys(row);
      const placeholders = cols.map((_, idx) => `$${idx + 1}`).join(", ");
      const values = cols.map((c) => row[c]);
      const sql = `INSERT INTO ${table} (${cols.join(", ")}) VALUES (${placeholders}) ON CONFLICT DO NOTHING`;
      const res = await client.query(sql, values);
      inserted += Number(res.rowCount || 0);
    }
    console.log(`COPY ${table}: ${inserted}/${rows.length} rows inserted (duplicates skipped)`);
  }

  console.log("Migration from SQLite to CockroachDB complete.");
} finally {
  sqlite.close();
  await client.end().catch(() => {});
}

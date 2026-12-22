import fs from "node:fs";
import path from "node:path";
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
  console.error("ERROR: DATABASE_URL is not set. Add it to .env.local (see .env.example).");
  process.exit(1);
}

const useSsl = url.includes("cockroachlabs.cloud") || url.includes("sslmode=");
const rejectUnauthorized = process.env.DATABASE_SSL_REJECT_UNAUTHORIZED !== "false";

const client = new pg.Client({
  connectionString: url,
  ssl: useSsl ? { rejectUnauthorized } : undefined,
});

try {
  await client.connect();
  const info = await client.query("SELECT version(), current_database() AS db");
  console.log("Connected to database:", info.rows[0].db);
  console.log("Server version:", info.rows[0].version);

  const schemaPath = path.join(process.cwd(), "scripts", "cockroachdb-schema.sql");
  if (fs.existsSync(schemaPath)) {
    const ddl = fs.readFileSync(schemaPath, "utf8");
    await client.query(ddl);
    console.log("Schema verified/initialized from scripts/cockroachdb-schema.sql");
  }

  const tables = await client.query(
    "SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' ORDER BY table_name"
  );
  console.log(
    `Public tables (${tables.rows.length}):`,
    tables.rows.map((r) => r.table_name).join(", ")
  );
} finally {
  await client.end().catch(() => {});
}

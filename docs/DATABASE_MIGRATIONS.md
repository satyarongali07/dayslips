# Database Migrations & CockroachDB Cloud Setup

Dayslip uses an **async dual-driver repository** in `src/lib/db.ts`:
- **CockroachDB Cloud (`pg`)** when `DATABASE_URL` is set in the environment (`.env.local` or deployment secrets).
- **Local SQLite (`node:sqlite`, WAL)** at `data/dayslip.db` when `DATABASE_URL` is omitted (zero-config local dev & isolated Vitest tests).

## Connecting to CockroachDB Cloud (`live-deer`)

1. Copy `.env.example` to `.env.local`.
2. Paste your CockroachDB Cloud SQL connection string (cluster: `live-deer`, `v26.2.11`, GCP `europe-west1`) into `DATABASE_URL`:
   ```env
   DATABASE_URL="postgresql://<USER>:<PASSWORD>@<CLUSTER_HOST>:26257/defaultdb?sslmode=verify-full"
   ```
   *(You can use `/defaultdb` directly or create a dedicated `/dayslip` database in the CockroachDB Cloud Console.)*
3. Verify connectivity and initialize all 11 tables:
   ```bash
   npm run db:test
   ```
4. *(Optional)* Copy existing local SQLite data from `data/dayslip.db` into CockroachDB idempotently (`ON CONFLICT DO NOTHING`):
   ```bash
   npm run db:migrate:sqlite
   ```
5. Restart the Next.js server (`npm run dev` or `npm run build && npm run start`).

All 11 tables are also created automatically (`CREATE TABLE IF NOT EXISTS`) on first connection by `src/lib/db.ts` — and standalone DDL lives in [cockroachdb-schema.sql](file:///C:/Users/satya/Desktop/projects/dayslips/scripts/cockroachdb-schema.sql).

## Applied Migrations (`schema_migrations`)

- `001_user_handwriting_font` — Adds `users.handwriting_font`.
- `002_habit_measurements_challenges_desktop` — Extends `grids` & `grid_entries.value`; creates `challenges`, `desktop_tokens`, `share_links`.
- `003_desktop_idempotency_and_expiry` — Adds `desktop_tokens.expires_at` (90-day expiry) and creates `desktop_idempotency` for exact-once offline queue retries.

## Placeholder & RSC Notes

- `toPgSql()` converts SQLite `?` placeholders outside single-quoted string literals to PostgreSQL/CockroachDB `$1, $2, ...`.
- Every row is normalized through `toPlain()` / `toPlainList()` for React Server Component serialization.

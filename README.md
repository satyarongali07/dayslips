# Dayslip

**Your year in squares. Your progress in print.**

Dayslip is an analog-stationery visual accountability ecosystem pairing a Next.js 16 web application with a modular native Windows 10/11 desktop app (`Dayslip.exe`) and four interactive floating desktop widgets.

## Windows Desktop Features

- **Four Native Floating Widget Types:** *Small (Today)*, *Medium (Habit Tracker + Live Timer)*, *Large (Full 365/366-day Year in Squares + Day Inspector)*, and *Receipt (Yesterday/Today + 384px Thermal Export)*.
- **Full Widget Manager:** Multiple independent instances, duplicate, opacity slider, always-on-top, click-through mode, monitor-removal recovery, 8 stationery themes, atomic JSON persistence with corruption quarantine.
- **6-Section Desktop Hub:** *Home*, *Trackers*, *Challenges*, *Receipts*, *Widgets*, and *Settings* (plus **Local-First Mode**, Sync Conflict resolver, Quick Entry dialog, and JSON Backup Export/Import).
- **Windows Integration:** 11-action System Tray menu, single-instance wake, `--background` per-user startup shortcut, Per-Monitor V2 DPI manifest, configurable milestone/challenge/reminder notifications.
- **Offline-First & Secure:** DPAPI-encrypted 90-day bearer tokens, token revocation on Sign Out, idempotent offline queue (`idempotencyKey`), conflict detection (`baseUpdatedAt`), ETag/`304` receipt caching.

## Install & Launch (Windows 10 / 11)

- **Interactive Setup Wizard:** Run `releases\Dayslip-Setup-1.0.0.exe` (no admin rights, Python, or Node required).
- **Silent Install:** `Dayslip-Setup-1.0.0.exe /S` (optional `/Dir="C:\Path"`, `/Startup`, `/NoShortcuts`, `/NoLaunch`).
- **Silent Uninstall:** `Uninstall-Dayslip.exe /S /uninstall /Dir="<installDir>"` (preserves `%LOCALAPPDATA%\Dayslip` user data unless `/PurgeData` is passed).
- **Rebuild from Source:**
  ```powershell
  powershell -ExecutionPolicy Bypass -File desktop-app\build-desktop.ps1
  .\desktop-app\dist\DayslipTests.exe
  ```

## Database Setup (CockroachDB Cloud or Local SQLite)

Dayslip works out of the box with local SQLite (`data/dayslip.db`), and connects directly to **CockroachDB Cloud** (`pg`) whenever `DATABASE_URL` is configured:

```bash
cp .env.example .env.local   # Add your CockroachDB Cloud DATABASE_URL
npm run db:test              # Verify connection & initialize all 11 tables
npm run db:migrate:sqlite    # (Optional) Copy existing local SQLite rows
```

See [Database Migrations](docs/DATABASE_MIGRATIONS.md) and [cockroachdb-schema.sql](scripts/cockroachdb-schema.sql) for details.

## Web App & Checks

```bash
npm install
npm run dev      # http://localhost:3000  (Download page: /download)
npm test         # Vitest unit/integration suite
npm run lint     # ESLint
npx tsc --noEmit # TypeScript
npm run build    # Production build
```

## Documentation

- [Architecture](docs/ARCHITECTURE.md)
- [Database Migrations](docs/DATABASE_MIGRATIONS.md)
- [Security Audit](docs/SECURITY_AUDIT.md)
- [Release Notes](docs/RELEASE_NOTES.md)

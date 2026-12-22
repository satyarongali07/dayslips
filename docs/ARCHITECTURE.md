# Dayslip Architecture

**Tagline:** Your year in squares. Your progress in print.

## System Overview

Dayslip pairs a Next.js 16 + SQLite web/API backend with a modular native Windows 10/11 desktop application (`Dayslip.exe`) and standalone per-user installer (`Dayslip-Setup-1.0.0.exe`).

```text
+----------------------------------------------------------------------+
|                      Next.js 16 Web App & API                        |
|  /journals  /journals/challenges  /journals/receipts  /download      |
|  /api/desktop/{auth,sync,checkin,grids,challenges,receipt,version}   |
|  /api/download/windows   /w/[token].{png,json}   /share/[slug]       |
+-------------------------------+--------------------------------------+
                                |
        +-----------------------+-----------------------+
        |     src/lib/db.ts (Async Dual-Driver)         |
        |  DATABASE_URL set  -> CockroachDB Cloud (pg)  |
        |  DATABASE_URL unset -> SQLite (node:sqlite)   |
        +-----------------------------------------------+
                                |
          +---------------------+---------------------+
          |                                           |
+---------v-------------------------+     +-----------v--------------+
|  Windows Desktop (Dayslip.exe)    |     |  Thermal Printer Watcher |
|  desktop-app/src/*.cs (12 files)  |     |  ~/MorningSlips/inbox    |
|  Per-Monitor V2 DPI Manifest      +----->  384px monochrome PNG    |
|  4 Floating Desktop Widget Types  |     +--------------------------+
|  11-Action System Tray + Startup  |
|  DPAPI session.dat + Local-First  |
|  Idempotent Queue + Conflicts     |
+-----------------------------------+
```

## Modular Desktop Architecture (`desktop-app/src/`)

| File | Responsibility |
| :--- | :--- |
| `AssemblyInfo.cs` | Product/version metadata (`1.0.0.0`) |
| `Models.cs` | Data contracts for sessions, settings, widgets, queued operations, conflicts, snapshots |
| `JsonHelper.cs` | `JavaScriptSerializer` typed wrapper |
| `ThemeCatalog.cs` | All 8 Dayslip paper themes + stationery desk tokens |
| `Win32Helper.cs` | `WS_EX_TOOLWINDOW`, `WS_EX_TRANSPARENT` click-through, multi-monitor recovery, `--background` startup shortcut |
| `StorageService.cs` | Atomic `.tmp`/`.bak` writes, corrupt-file quarantine, DPAPI `session.dat`, ETag receipt cache, backup export/import |
| `LocalDataEngine.cs` | Local-First tracking engine (Reading/Workout/Coding starters, 365/366 leap-year helpers, streaks, XP, challenges) |
| `SyncService.cs` | TLS 1.2+ `HttpClient`, auth/logout, full-year sync, idempotent queue flush, conflict capture, ETag/304 receipts |
| `FloatingWidgetWindow.cs` | Native frameless resizable WPF window implementing **Small**, **Medium**, **Large**, and **Receipt** widgets |
| `MainWindowView.cs` | 6-section warm-stationery desktop hub (*Home*, *Trackers*, *Challenges*, *Receipts*, *Widgets*, *Settings*) + conflict resolver |
| `DayslipController.cs` | 11-item System Tray, display-change monitor recovery, timer tracking, notifications, clean resource disposal |
| `Program.cs` | Single-instance `Mutex` + `EventWaitHandle` wake/shutdown IPC, setup-in-progress guard, `--background`, and `--smoke-test` modes |

## Desktop Framework Decision

Built on native **.NET Framework 4.x WPF (C# 5.0)** with Per-Monitor V2 DPI manifest (`desktop-app/app.manifest`) because `cargo`, `rustc`, `dotnet`, Inno Setup, and NSIS are not installed in this environment, whereas `v4.0.30319\csc.exe` and WPF are built into Windows 10/11. Result: zero runtime downloads, zero admin rights, and a **169,984-byte** standalone installer.

## Data Separation & Sync Semantics

1. **Local desktop cache** (`%LOCALAPPDATA%\Dayslip\cache\`): Last synced desk JSON + ETag-indexed receipt PNGs.
2. **Local pending operations** (`offline-queue.json`): Mutations (`set` / `clear`) tagged with unique `idempotencyKey` and `baseUpdatedAt`.
3. **Explicit sync conflicts** (`conflicts.json`): Server returns conflicts instead of silently overwriting when `baseUpdatedAt` is stale; user resolves via **Keep Local** (`force: true`) or **Use Server**.
4. **Local-First standalone store** (`local-store.json`): Allows full desktop tracking without a server account.
5. **Authoritative server database** (`data/dayslip.db`): Single-node SQLite (`node:sqlite`, WAL). Multi-user serverless deployments should migrate to PostgreSQL/Supabase with RLS.

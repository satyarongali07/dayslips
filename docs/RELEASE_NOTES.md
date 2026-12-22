# Dayslip Release Notes — v1.0.0

**Release Date:** 2026-12-21  
**Tagline:** Your year in squares. Your progress in print.

## Desktop Application & Widgets (`Dayslip.exe` + `Dayslip-Setup-1.0.0.exe`)

- Modular 12-file native .NET Framework 4.x WPF architecture with **Per-Monitor V2 DPI awareness** (`app.manifest`).
- **4 Complete Floating Desktop Widget Types** (native Windows windows, draggable, resizable, `WS_EX_TOOLWINDOW`, focus-safe):
  - **Small (Today):** Date, Day X/365(6), progress %, done/total, streak, quick toggle/undo chip, Journal link.
  - **Medium (Habit Tracker):** `All`/`Remaining`/`Done` filters, 1-click check-in & undo, inline numeric measurement box, quick note, **live elapsed Start/Stop timer** (auto-logs duration), inline `+ Habit`.
  - **Large (Year in Squares):** Full **365/366-day** interactive annual grid (53×7), grid selector dropdown, year navigator (`< YYYY >`), today highlight, and Day Inspector to view/edit/undo any date.
  - **Receipt:** Yesterday/Today selector, ETag-cached rendered PNG preview, text fallback offline, Open Full Receipt, and 384px thermal print export.
- **Widget Manager:** Multiple independent instances, Duplicate, Opacity slider (35–100%), Always-on-Top, Click-Through mode (with Tray safety restore), Restore on Startup, Reset Positions, Restore Default Layout, and all **8 Dayslip themes**.
- **6-Section Main Hub:** *Home*, *Trackers*, *Challenges*, *Receipts*, *Widgets*, *Settings* + Login / **Local-First Mode** + Sync Conflict Resolver + Quick Entry dialog + JSON Backup Export/Import.
- **Windows Integration:** 11-action System Tray menu, single-instance wake listener, `--background` startup shortcut, `DisplaySettingsChanged` off-screen monitor recovery, and configurable non-spammy notifications.
- **Offline-First Reliability:** Atomic `.tmp`/`.bak` writes, corrupt `widgets.json` quarantine, idempotent check-in queue (`idempotencyKey`), explicit conflict detection (`baseUpdatedAt` + Keep Local / Use Server), 90-day expiring DPAPI-encrypted desktop tokens, and token revocation on Sign Out.

## Release Artifacts

- **Installer:** `releases/Dayslip-Setup-1.0.0.exe` (also copied to `public/downloads/Dayslip-Setup-1.0.0.exe`)
- **Size:** `186,368 bytes`
- **SHA-256:** `e0b53560e8923dba5b2889002e46a3b731df160d72679f3439b76b92ea5ca507`
- **Desktop binary (`Dayslip.exe`):** `145,408 bytes`

## Safe Installation, Upgrade & Uninstall (File-Lock Fix)

- **Graceful Shutdown IPC:** `Dayslip.exe` listens on `Local\DayslipDesktopShutdown` alongside `Local\DayslipDesktopWake`, flushing widget positions, settings, and local state before closing widgets, tray icon, and releasing `Local\DayslipDesktopApp`.
- **Setup-in-Progress Guard:** Installer holds `Local\DayslipSetupInstance` (preventing double-launched installers and preventing Windows Startup from racing during upgrades), releasing it right before launching the updated app.
- **File-Lock & Transactional Rollback:** `DayslipSetup.cs` detects running current-user `Dayslip` processes, prompts **Close Dayslip & Continue / Cancel Installation** (and never force-closes without explicit user confirmation), verifies `Dayslip.exe` is unlocked, checks free disk space (`>= 20 MB`), stages `.new` files with `.rollback` recovery, preserves existing install location & all `%LOCALAPPDATA%\Dayslip` user data, and provides an interactive uninstall dialog with opt-in data deletion.

## Known Limitations

- Installer and executable are **unsigned** (Windows SmartScreen may display an "Unknown Publisher" prompt).
- Physical 57mm Bluetooth/USB thermal printer paper feed was not tested; 384px monochrome PNG generation (`nonBW=0`) is verified programmatically.
- Interactive human mouse/keyboard walkthrough across dual physical monitors was not executed; `Win32Helper.ClampToAvailableScreens` monitor-removal recovery, live WPF window creation, and all API flows were verified automatically.
- In-place auto-update downloader is not yet implemented (`Check for Updates` queries `GET /api/desktop/version`).

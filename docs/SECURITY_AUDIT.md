# Security Audit Report — Dayslip v1.0.0

## Controls Implemented & Verified

| Area | Control | Status |
| :--- | :--- | :--- |
| **Public Widget JSON Privacy** | Audited `src/app/w/[token]/route.ts` and patched `daily_slip` JSON to strip private `journalAnswer` and `todayGrids[].note`. | **Fixed & Verified** (live E2E checked `RESOLVED_LOCAL` absent) |
| **Passwords** | 5-rule policy + `bcryptjs` hashing; never stored plaintext on disk or client. | Verified (`db-auth.test.ts`) |
| **Desktop Bearer Tokens** | Random `ds_...` token; server stores **SHA-256 hash only**; default **90-day expiry** enforced in `verifyDesktopToken()`; `DELETE /api/desktop/auth` revokes immediately. | Verified (`desktop-sync.test.ts` + live E2E) |
| **Local Token Protection** | `Dayslip.exe` encrypts `%LOCALAPPDATA%\Dayslip\session.dat` via **Windows DPAPI** (`DataProtectionScope.CurrentUser`). | Implemented in `StorageService.cs` |
| **Idempotency & Conflict Safety** | Per-user `desktop_idempotency` table prevents duplicate check-ins on retry; `baseUpdatedAt` check prevents silent overwrites. | Verified (`desktop-sync.test.ts` + live E2E) |
| **API Ownership Isolation** | All 6 desktop endpoints require Bearer auth (`401` when absent/invalid/expired) and scope mutations to `user.id`. | Verified (unit + live E2E) |
| **Public Share Links** | Private by default, revocable (`revoked = 1` -> `404`), strip private notes & email addresses. | Verified (`security.test.ts` + live E2E) |
| **Rate Limiting** | Sliding-window limiter on `loginAction`, `signupAction`, and `POST /api/desktop/auth`. | Verified (`security.test.ts`) |
| **HTTP Security Headers** | `X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`, `Referrer-Policy: strict-origin-when-cross-origin`. | Verified (live E2E) |
| **Safe File Persistence** | Atomic `.tmp`/`.bak` writes + corrupt-file quarantine (`.corrupt.<timestamp>.json`) in `StorageService.cs`. | Verified (`DayslipTests.exe`) |

## Known Security & Operational Considerations

- **Unsigned binaries:** `Dayslip.exe` and `Dayslip-Setup-1.0.0.exe` do not carry an Authenticode certificate, so Windows SmartScreen may show an "Unknown Publisher" prompt until signed.
- **Process-local rate limiter:** Multi-instance web deployments should use Redis or an edge WAF limiter.
- **HTTPS required remotely:** Always serve remote production endpoints over TLS/HTTPS.
- **Single-node SQLite:** Migrate to PostgreSQL/Supabase with RLS for multi-region serverless hosting.

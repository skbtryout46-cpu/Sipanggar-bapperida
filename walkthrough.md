# Security Summary

**Reviewed Files**: 14
**Issues Resolved**: 8

### Issues Resolved
| Area | File | Line | What Was Happening | Impact | Status | How It Was Fixed |
|---|---|---|---|---|---|---|
| Hardcoded & Passwordless Credentials | `src/config/appConfig.ts`, `src/pages/LoginPage.tsx` | 118, 12 | Plaintext passwords (`passwordDemo`) were embedded in the client bundle and passwordless quick-login buttons bypassed credential verification. | High | Fixed | Removed plaintext credentials and quick-login bypasses; moved credential verification to server-side `scrypt` hashing (`server/authStore.ts`) with environment secret support and a one-time initial password setup flow. |
| Client-Only Session & Budget Data Exposure | `src/services/storageService.ts`, `src/data/initialSnapshot.ts`, `src/App.tsx` | 26, 505, 41 | Session identity and full budget snapshot data were stored in `localStorage` and bundled directly into unauthenticated client JavaScript. | High | Fixed | Moved baseline data to `server/baselineData.ts`, enforced authenticated Bearer sessions held strictly in JavaScript memory (`src/services/apiClient.ts`), and purged legacy `localStorage` data on load and logout. |
| Missing Backend Auth & RBAC Enforcement | `package.json`, `server.ts` | 7, 1 | Application ran as a client-only Vite SPA without backend authorization or role checks on admin mutations. | High | Fixed | Added Express backend (`server.ts`) protecting all `/api/*` routes with `requireAuth` and enforcing Admin-only access (`requireAdmin`) on imports, deletes, settings, audits, backups, and external syncs. |
| Unbounded Login Attempts & Missing Idle Timeout | `server/authStore.ts`, `src/App.tsx` | 210, 121 | Repeated failed logins were unlimited and inactive sessions never expired automatically. | Medium | Fixed | Added per-IP/account failed-attempt tracking locking out after 5 failures for 5 minutes (HTTP `429`), plus 15-minute idle session timeout enforced on both client and server. |
| Outbound Request Target Risk (Remote Sync & Google Sheets) | `src/services/storageService.ts`, `src/utils/excelParser.ts` | 221, 638 | Browser sent remote API tokens directly and fetched arbitrary URLs from client code. | High | Fixed | Routed both remote sync (`/api/sync`) and Google Sheets CSV import (`/api/import/fetch-gsheet`) through server-side HTTPS-only proxies with private IP, localhost, metadata IP, and DNS rebinding checks (`server/security.ts`). |
| Exposed Remote API Token | `src/services/storageService.ts`, `src/pages/PengaturanPage.tsx` | 129, 237 | Integration bearer tokens were persisted in `localStorage` and echoed into browser state. | High | Fixed | Kept `remoteApiToken` exclusively on the server (`server/workspaceStore.ts`) and returned only masked status indicators to the client. |
| Spreadsheet Formula Injection & Unvalidated Uploads | `src/utils/excelParser.ts` | 584, 1363 | Exported Excel cells starting with formula prefixes (`=`, `+`, `-`, `@`) were unescaped and uploaded files lacked size/extension limits. | Medium | Fixed | Added formula-prefix neutralization (`'`) on exported text cells and enforced `.xlsx/.xls/.csv` extension and 10 MB size checks on uploads. |
| Missing Audit Trail & Periodic Backups | `server/auditStore.ts`, `server/backupStore.ts` | 1, 1 | Security events (logins, lockouts, role denials, data changes) and automated backups were not recorded. | Medium | Fixed | Implemented persistent Audit Trail logging (`server/auditStore.ts`) and scheduled 30-minute plus pre-mutation backups with SHA-256 integrity verification (`server/backupStore.ts`). |

### Safeguards Verified
| Area | File | How It's Protected |
|---|---|---|
| Password Hashing & First-Run Setup | `server/authStore.ts`, `server/security.ts` | Passwords are salted with 16 random bytes and hashed using `crypto.scryptSync` with `crypto.timingSafeEqual` verification; one-time setup locks immediately once claimed. |
| Prototype Pollution & Path Safety | `server/security.ts`, `server/backupStore.ts` | All JSON inputs strip `__proto__`, `constructor`, and `prototype`; backup and snapshot IDs are strictly allowlisted and path-resolved inside `server-data/`. |
| HTTP Security Headers & CORS | `server/security.ts` | Sets `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Cache-Control: no-store` on `/api/*`, and same-origin CORS checks without blocking iframe preview rendering. |
| Session Termination | `server.ts`, `src/App.tsx` | `POST /api/auth/logout` revokes the server session token immediately and client memory state is cleared, preventing token replay. |

## PoC Verification

### Unauthenticated Access & Client Bundle Data Isolation
#### Summary
| Field | Value |
|---|---|
| Issue Type | Missing Authentication Check & Client Data Exposure |
| Impact | High |
| Affected File | `server.ts:46` |
| Test Scenario | Unauthenticated `GET /api/workspace` request and inspection of compiled `dist/assets/*.js` |

#### How It Was Fixed
Moved baseline budget data out of the client bundle into `server/baselineData.ts` and protected `/api/workspace` with `requireAuth`.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Client requests `GET /api/workspace` without an `Authorization: Bearer` header | Enters `requireAuth` at `server.ts:46` |
| 2 | `verifySessionToken` detects missing token in `server/authStore.ts` | Rejects request |
| 3 | Server returns HTTP `401` and `dist/assets/*.js` contains zero budget/credential strings | **Handled Safely** |

#### Conclusion
**Fix Verified** - Unauthenticated callers receive HTTP `401` and cannot read financial figures from either the API or static bundle.

### Role-Based Access Control (Pimpinan vs Admin Keuangan)
#### Summary
| Field | Value |
|---|---|
| Issue Type | Missing Server-Side Authorization Check |
| Impact | High |
| Affected File | `server.ts:69` |
| Test Scenario | Authenticated `pimpinan` session sends `GET /api/audit`, `GET /api/backups`, `PUT /api/settings`, and `DELETE /api/snapshots/snap-2026-aktif` |

#### How It Was Fixed
Added `requireAdmin` middleware checking `req.authContext.user.role === 'admin'` and logging denied attempts to the Audit Trail.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Authenticated Pimpinan token reaches `requireAuth` -> `requireAdmin` (`server.ts:69`) | Role checked (`pimpinan !== 'admin'`) |
| 2 | Server appends `ACCESS_DENIED` entry via `appendAuditLog` (`server.ts:78`) | Attempt logged |
| 3 | Server responds with HTTP `403 Forbidden` on all four administrative endpoints | **Handled Safely** |

#### Conclusion
**Fix Verified** - Pimpinan accounts can view monitoring data (`200`) but are strictly blocked (`403`) from administrative actions and logs.

### Login Brute-Force Rate Limiting & Lockout
#### Summary
| Field | Value |
|---|---|
| Issue Type | Unlimited Failed Login Attempts |
| Impact | Medium |
| Affected File | `server/authStore.ts:210` |
| Test Scenario | 5 consecutive failed `POST /api/auth/login` attempts for `kaban.bapperida` |

#### How It Was Fixed
Added sliding-window attempt tracking in `authenticateLogin` that blocks login for 300 seconds after 5 failed attempts and records `LOGIN_LOCKED`.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Attempts 1–4 fail password verification in `server/authStore.ts:261` | HTTP `401` with remaining attempt count |
| 2 | Attempt 5 reaches `MAX_FAILED_ATTEMPTS` (`server/authStore.ts:269`) | Sets 5-minute `lockedUntil` and logs `LOGIN_LOCKED` |
| 3 | Server returns HTTP `429` with `retryAfterSeconds` | **Handled Safely** |

#### Conclusion
**Fix Verified** - Repeated invalid logins trigger an immediate 5-minute temporary lockout enforced by the server.

### Outbound Sync & Google Sheets SSRF Protection
#### Summary
| Field | Value |
|---|---|
| Issue Type | Unvalidated Outbound Request URL (SSRF) |
| Impact | High |
| Affected File | `server/security.ts:116` |
| Test Scenario | Authenticated admin calls `POST /api/sync` with `http://169.254.169.254/latest/meta-data/`, `https://169.254.169.254/latest/meta-data/`, and `https://localhost:8443/internal` |

#### How It Was Fixed
`validateSafeExternalUrl` enforces HTTPS, rejects localhost/internal hostnames, blocks private/link-local/metadata IP ranges, and verifies resolved DNS records before connecting.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Payload arrives at `/api/sync` (`server.ts:441`) | Calls `fetchExternalWithSafeRedirects` -> `validateSafeExternalUrl` |
| 2 | Scheme check (`server/security.ts:128`) and private IP/hostname checks (`server/security.ts:144-169`) | Blocks metadata IP and localhost before `fetch` |
| 3 | Server returns HTTP `400` without making any outbound network connection | **Handled Safely** |

#### Conclusion
**Fix Verified** - Non-HTTPS, localhost, and cloud metadata IP destinations are rejected before any outbound request occurs.

### Server-Side Logout & Session Token Revocation
#### Summary
| Field | Value |
|---|---|
| Issue Type | Incomplete Session Termination |
| Impact | High |
| Affected File | `server.ts:198` |
| Test Scenario | Client calls `POST /api/auth/logout` and replays the same Bearer token on `GET /api/workspace` |

#### How It Was Fixed
`revokeSessionToken` deletes the hashed session from the server session map, writes a `LOGOUT` audit entry, and clears client memory state.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | `POST /api/auth/logout` invokes `revokeSessionToken` (`server/authStore.ts:386`) | Deletes session entry from `sessions` Map |
| 2 | Replayed `GET /api/workspace` invokes `verifySessionToken` (`server/authStore.ts:313`) | Token hash no longer found |
| 3 | Server returns HTTP `401 Unauthorized` | **Handled Safely** |

#### Conclusion
**Fix Verified** - Logged-out tokens are immediately invalidated on the server and cannot be replayed.

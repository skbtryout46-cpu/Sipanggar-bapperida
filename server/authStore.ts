import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { USER_ACCOUNT_DIRECTORY } from '../src/config/appConfig.ts';
import type { AuthStatusResponse, UserAccount } from '../src/types/budget.ts';
import { appendAuditLog } from './auditStore.ts';
import {
  SERVER_DATA_DIR,
  ensureDirSecure,
  hashPassword,
  validatePasswordStrength,
  verifyPassword,
  writeFileAtomicSecure,
} from './security.ts';

const AUTH_FILE = path.join(SERVER_DATA_DIR, 'auth.json');

export const IDLE_TIMEOUT_MS = 15 * 60 * 1000; // 15 menit tidak aktif
export const ABSOLUTE_SESSION_MS = 8 * 60 * 60 * 1000; // 8 jam maksimal
const MAX_FAILED_ATTEMPTS = 5;
const ATTEMPT_WINDOW_MS = 15 * 60 * 1000;
const LOCKOUT_DURATION_MS = 5 * 60 * 1000; // 5 menit blokir sementara

interface StoredCredentialMap {
  [userId: string]: {
    passwordHash: string;
    updatedAt: string;
  };
}

interface SessionRecord {
  tokenHash: string;
  user: UserAccount;
  createdAt: number;
  lastActivityAt: number;
  expiresAt: number;
  ipAddress: string;
}

interface AttemptTracker {
  failures: number[];
  lockedUntil: number;
}

const sessions = new Map<string, SessionRecord>();
const attemptMap = new Map<string, AttemptTracker>();
let persistedCredentialsCache: StoredCredentialMap | null = null;

function loadPersistedCredentials(): StoredCredentialMap {
  if (persistedCredentialsCache) return persistedCredentialsCache;
  ensureDirSecure(SERVER_DATA_DIR);
  try {
    if (fs.existsSync(AUTH_FILE)) {
      const raw = fs.readFileSync(AUTH_FILE, 'utf8');
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        persistedCredentialsCache = parsed as StoredCredentialMap;
        return persistedCredentialsCache;
      }
    }
  } catch {
    // Mulai kosong jika file rusak/belum ada
  }
  persistedCredentialsCache = {};
  return persistedCredentialsCache;
}

function savePersistedCredentials(creds: StoredCredentialMap): void {
  persistedCredentialsCache = creds;
  writeFileAtomicSecure(AUTH_FILE, JSON.stringify(creds, null, 2));
}

function getEnvPasscodeForUser(user: UserAccount): string | null {
  if (user.role === 'admin') {
    const val = (process.env.ADMIN_PASSCODE || '').trim();
    return val || null;
  }
  if (user.role === 'pimpinan') {
    const val = (process.env.PIMPINAN_PASSCODE || '').trim();
    return val || null;
  }
  return null;
}

function hasCredentialForUser(user: UserAccount): boolean {
  if (getEnvPasscodeForUser(user)) return true;
  const creds = loadPersistedCredentials();
  return Boolean(creds[user.id]?.passwordHash);
}

function checkUserPassword(user: UserAccount, candidatePassword: string): boolean {
  const envPass = getEnvPasscodeForUser(user);
  if (envPass) {
    const a = Buffer.from(candidatePassword, 'utf8');
    const b = Buffer.from(envPass, 'utf8');
    if (a.length !== b.length) return false;
    return crypto.timingSafeEqual(a, b);
  }
  const creds = loadPersistedCredentials();
  const stored = creds[user.id]?.passwordHash;
  if (!stored) return false;
  return verifyPassword(candidatePassword, stored);
}

function hashSessionToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

function createSession(user: UserAccount, ipAddress: string): {
  token: string;
  idleTimeoutMs: number;
  expiresAt: string;
} {
  const token = crypto.randomBytes(32).toString('hex');
  const tokenHash = hashSessionToken(token);
  const now = Date.now();
  const expiresAt = now + ABSOLUTE_SESSION_MS;

  sessions.set(tokenHash, {
    tokenHash,
    user,
    createdAt: now,
    lastActivityAt: now,
    expiresAt,
    ipAddress,
  });

  return {
    token,
    idleTimeoutMs: IDLE_TIMEOUT_MS,
    expiresAt: new Date(expiresAt).toISOString(),
  };
}

export function getAuthStatus(): AuthStatusResponse {
  const uninitializedUsernames = USER_ACCOUNT_DIRECTORY.filter(
    (u) => !hasCredentialForUser(u),
  ).map((u) => u.username);

  return {
    needsSetup: uninitializedUsernames.length > 0,
    uninitializedUsernames,
    idleTimeoutMs: IDLE_TIMEOUT_MS,
    accounts: USER_ACCOUNT_DIRECTORY.map((u) => ({
      id: u.id,
      username: u.username,
      namaLengkap: u.namaLengkap,
      jabatan: u.jabatan,
      role: u.role,
      roleLabel: u.roleLabel,
    })),
  };
}

export function setupInitialCredentials(
  adminPassword: string,
  pimpinanPassword: string,
  ipAddress: string,
):
  | {
      ok: true;
      user: UserAccount;
      token: string;
      idleTimeoutMs: number;
      expiresAt: string;
    }
  | { ok: false; statusCode: number; error: string } {
  const status = getAuthStatus();
  if (!status.needsSetup) {
    return {
      ok: false,
      statusCode: 403,
      error: 'Konfigurasi kata sandi awal telah selesai dan terkunci.',
    };
  }

  const adminUser = USER_ACCOUNT_DIRECTORY.find((u) => u.role === 'admin')!;
  const pimpinanUser = USER_ACCOUNT_DIRECTORY.find((u) => u.role === 'pimpinan')!;

  const creds = { ...loadPersistedCredentials() };
  const nowIso = new Date().toISOString();

  if (!hasCredentialForUser(adminUser)) {
    const err = validatePasswordStrength(adminPassword);
    if (err) {
      return {
        ok: false,
        statusCode: 400,
        error: `Kata sandi Admin Keuangan: ${err}`,
      };
    }
    creds[adminUser.id] = {
      passwordHash: hashPassword(adminPassword),
      updatedAt: nowIso,
    };
  }

  if (!hasCredentialForUser(pimpinanUser)) {
    const err = validatePasswordStrength(pimpinanPassword);
    if (err) {
      return {
        ok: false,
        statusCode: 400,
        error: `Kata sandi Pimpinan: ${err}`,
      };
    }
    creds[pimpinanUser.id] = {
      passwordHash: hashPassword(pimpinanPassword),
      updatedAt: nowIso,
    };
  }

  savePersistedCredentials(creds);

  appendAuditLog({
    userId: adminUser.id,
    username: adminUser.username,
    namaLengkap: adminUser.namaLengkap,
    role: adminUser.role,
    action: 'AUTH_SETUP',
    target: 'Sistem Autentikasi',
    status: 'berhasil',
    ipAddress,
    detail: 'Inisialisasi kata sandi awal akun Admin Keuangan dan Pimpinan selesai.',
  });

  const session = createSession(adminUser, ipAddress);
  appendAuditLog({
    userId: adminUser.id,
    username: adminUser.username,
    namaLengkap: adminUser.namaLengkap,
    role: adminUser.role,
    action: 'LOGIN_SUCCESS',
    target: 'Sesi Pengguna',
    status: 'berhasil',
    ipAddress,
    detail: 'Masuk otomatis setelah konfigurasi keamanan awal akun.',
  });

  return {
    ok: true,
    user: adminUser,
    ...session,
  };
}

function getLockoutKey(ipAddress: string, username: string): string {
  return `${ipAddress}::${username.trim().toLowerCase()}`;
}

export function authenticateLogin(
  usernameRaw: string,
  passwordRaw: string,
  ipAddress: string,
):
  | {
      ok: true;
      user: UserAccount;
      token: string;
      idleTimeoutMs: number;
      expiresAt: string;
    }
  | {
      ok: false;
      statusCode: number;
      error: string;
      retryAfterSeconds?: number;
      remainingAttempts?: number;
    } {
  const status = getAuthStatus();
  if (status.needsSetup) {
    return {
      ok: false,
      statusCode: 428,
      error: 'Konfigurasi kata sandi awal belum diselesaikan.',
    };
  }

  const username = String(usernameRaw ?? '').trim().toLowerCase();
  const password = String(passwordRaw ?? '');
  const now = Date.now();
  const key = getLockoutKey(ipAddress, username);

  const tracker = attemptMap.get(key) || { failures: [], lockedUntil: 0 };
  if (tracker.lockedUntil > now) {
    const retryAfterSeconds = Math.ceil((tracker.lockedUntil - now) / 1000);
    appendAuditLog({
      username: username || 'kosong',
      action: 'LOGIN_LOCKED',
      target: 'Autentikasi',
      status: 'ditolak',
      ipAddress,
      detail: `Percobaan login saat akun/IP diblokir sementara (${retryAfterSeconds} dtk tersisa).`,
    });
    return {
      ok: false,
      statusCode: 429,
      retryAfterSeconds,
      error: `Terlalu banyak percobaan login gagal. Coba lagi dalam ${retryAfterSeconds} detik.`,
    };
  }

  const matchedUser = USER_ACCOUNT_DIRECTORY.find(
    (u) => u.username.toLowerCase() === username,
  );
  const valid = matchedUser ? checkUserPassword(matchedUser, password) : false;

  if (!matchedUser || !valid) {
    const recentFailures = tracker.failures.filter(
      (t) => now - t < ATTEMPT_WINDOW_MS,
    );
    recentFailures.push(now);

    let lockedUntil = 0;
    if (recentFailures.length >= MAX_FAILED_ATTEMPTS) {
      lockedUntil = now + LOCKOUT_DURATION_MS;
      attemptMap.set(key, { failures: [], lockedUntil });

      appendAuditLog({
        userId: matchedUser?.id,
        username: username || 'kosong',
        namaLengkap: matchedUser?.namaLengkap,
        role: matchedUser?.role || 'anonim',
        action: 'LOGIN_LOCKED',
        target: 'Autentikasi',
        status: 'gagal',
        ipAddress,
        detail: `Login gagal ${MAX_FAILED_ATTEMPTS} kali berturut-turut; akses diblokir selama 5 menit.`,
      });

      return {
        ok: false,
        statusCode: 429,
        retryAfterSeconds: Math.ceil(LOCKOUT_DURATION_MS / 1000),
        error:
          'Batas 5 kali percobaan login gagal terlampaui. Akun dikunci sementara selama 5 menit.',
      };
    }

    attemptMap.set(key, { failures: recentFailures, lockedUntil: 0 });
    const remaining = MAX_FAILED_ATTEMPTS - recentFailures.length;

    appendAuditLog({
      userId: matchedUser?.id,
      username: username || 'kosong',
      namaLengkap: matchedUser?.namaLengkap,
      role: matchedUser?.role || 'anonim',
      action: 'LOGIN_FAILED',
      target: 'Autentikasi',
      status: 'gagal',
      ipAddress,
      detail: `Kredensial tidak sesuai (sisa ${remaining} percobaan sebelum blokir sementara).`,
    });

    return {
      ok: false,
      statusCode: 401,
      remainingAttempts: remaining,
      error: `Nama pengguna atau kata sandi tidak sesuai. Sisa percobaan: ${remaining}x.`,
    };
  }

  // Berhasil login -> bersihkan catatan kegagalan
  attemptMap.delete(key);
  const session = createSession(matchedUser, ipAddress);

  appendAuditLog({
    userId: matchedUser.id,
    username: matchedUser.username,
    namaLengkap: matchedUser.namaLengkap,
    role: matchedUser.role,
    action: 'LOGIN_SUCCESS',
    target: 'Sesi Pengguna',
    status: 'berhasil',
    ipAddress,
    detail: `Berhasil masuk sebagai ${matchedUser.roleLabel}.`,
  });

  return {
    ok: true,
    user: matchedUser,
    ...session,
  };
}

export function verifySessionToken(
  rawToken: string | undefined,
  ipAddress: string,
  options?: { touchActivity?: boolean },
):
  | { ok: true; session: SessionRecord }
  | { ok: false; reason: 'missing' | 'invalid' | 'idle_timeout' | 'expired'; message: string } {
  if (!rawToken) {
    return {
      ok: false,
      reason: 'missing',
      message: 'Autentikasi diperlukan untuk mengakses data SIPANGGAR.',
    };
  }

  const tokenHash = hashSessionToken(rawToken);
  const record = sessions.get(tokenHash);
  if (!record) {
    return {
      ok: false,
      reason: 'invalid',
      message: 'Sesi tidak valid atau telah diakhiri. Silakan masuk kembali.',
    };
  }

  const now = Date.now();
  if (now > record.expiresAt) {
    sessions.delete(tokenHash);
    appendAuditLog({
      userId: record.user.id,
      username: record.user.username,
      namaLengkap: record.user.namaLengkap,
      role: record.user.role,
      action: 'SESSION_TIMEOUT',
      target: 'Sesi Pengguna',
      status: 'gagal',
      ipAddress,
      detail: 'Sesi berakhir otomatis karena melewati batas durasi maksimal.',
    });
    return {
      ok: false,
      reason: 'expired',
      message: 'Masa berlaku sesi telah berakhir. Silakan login kembali.',
    };
  }

  if (now - record.lastActivityAt > IDLE_TIMEOUT_MS) {
    sessions.delete(tokenHash);
    appendAuditLog({
      userId: record.user.id,
      username: record.user.username,
      namaLengkap: record.user.namaLengkap,
      role: record.user.role,
      action: 'SESSION_TIMEOUT',
      target: 'Sesi Pengguna',
      status: 'gagal',
      ipAddress,
      detail: 'Sesi diakhiri otomatis karena tidak ada aktivitas selama 15 menit.',
    });
    return {
      ok: false,
      reason: 'idle_timeout',
      message: 'Sesi berakhir otomatis karena tidak ada aktivitas (idle timeout).',
    };
  }

  if (options?.touchActivity !== false) {
    record.lastActivityAt = now;
  }

  return { ok: true, session: record };
}

export function revokeSessionToken(
  rawToken: string | undefined,
  ipAddress: string,
  reason: 'manual' | 'idle_timeout' = 'manual',
): void {
  if (!rawToken) return;
  const tokenHash = hashSessionToken(rawToken);
  const record = sessions.get(tokenHash);
  if (!record) return;
  sessions.delete(tokenHash);

  appendAuditLog({
    userId: record.user.id,
    username: record.user.username,
    namaLengkap: record.user.namaLengkap,
    role: record.user.role,
    action: reason === 'idle_timeout' ? 'SESSION_TIMEOUT' : 'LOGOUT',
    target: 'Sesi Pengguna',
    status: 'berhasil',
    ipAddress,
    detail:
      reason === 'idle_timeout'
        ? 'Sesi diakhiri otomatis oleh sistem karena batas waktu tidak aktif tercapai.'
        : 'Pengguna melakukan logout dan sesi berhasil dicabut di server.',
  });
}

export function changeUserPassword(
  actor: UserAccount,
  targetUserId: string,
  currentAdminPassword: string,
  newPassword: string,
  currentTokenRaw: string,
  ipAddress: string,
): { ok: true } | { ok: false; statusCode: number; error: string } {
  if (actor.role !== 'admin') {
    return {
      ok: false,
      statusCode: 403,
      error: 'Hanya Admin Keuangan yang berwenang memperbarui kata sandi.',
    };
  }

  if (getEnvPasscodeForUser(USER_ACCOUNT_DIRECTORY.find((u) => u.id === targetUserId) || actor)) {
    return {
      ok: false,
      statusCode: 400,
      error:
        'Kata sandi akun ini dikelola melalui environment variable server (Secrets).',
    };
  }

  if (!checkUserPassword(actor, currentAdminPassword)) {
    appendAuditLog({
      userId: actor.id,
      username: actor.username,
      namaLengkap: actor.namaLengkap,
      role: actor.role,
      action: 'PASSWORD_CHANGED',
      target: targetUserId,
      status: 'gagal',
      ipAddress,
      detail: 'Gagal verifikasi kata sandi admin saat ini.',
    });
    return {
      ok: false,
      statusCode: 401,
      error: 'Kata sandi Admin saat ini tidak sesuai.',
    };
  }

  const targetUser = USER_ACCOUNT_DIRECTORY.find((u) => u.id === targetUserId);
  if (!targetUser) {
    return { ok: false, statusCode: 404, error: 'Akun target tidak ditemukan.' };
  }

  const strengthErr = validatePasswordStrength(newPassword);
  if (strengthErr) {
    return { ok: false, statusCode: 400, error: strengthErr };
  }

  const creds = { ...loadPersistedCredentials() };
  creds[targetUser.id] = {
    passwordHash: hashPassword(newPassword),
    updatedAt: new Date().toISOString(),
  };
  savePersistedCredentials(creds);

  // Cabut sesi aktif lain milik akun target (kecuali sesi admin yang sedang berjalan)
  const currentTokenHash = hashSessionToken(currentTokenRaw);
  for (const [k, s] of sessions.entries()) {
    if (s.user.id === targetUser.id && k !== currentTokenHash) {
      sessions.delete(k);
    }
  }

  appendAuditLog({
    userId: actor.id,
    username: actor.username,
    namaLengkap: actor.namaLengkap,
    role: actor.role,
    action: 'PASSWORD_CHANGED',
    target: targetUser.username,
    status: 'berhasil',
    ipAddress,
    detail: `Kata sandi akun ${targetUser.username} berhasil diperbarui.`,
  });

  return { ok: true };
}

import crypto from 'node:crypto';
import dns from 'node:dns/promises';
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import type { NextFunction, Request, Response } from 'express';

export const SERVER_DATA_DIR = path.resolve(process.cwd(), 'server-data');

export function ensureDirSecure(dirPath: string): void {
  if (!fs.existsSync(dirPath)) {
    fs.mkdirSync(dirPath, { recursive: true, mode: 0o700 });
  }
}

export function writeFileAtomicSecure(filePath: string, data: string): void {
  const dir = path.dirname(filePath);
  ensureDirSecure(dir);
  const tmpPath = `${filePath}.tmp-${process.pid}-${Date.now()}`;
  fs.writeFileSync(tmpPath, data, { encoding: 'utf8', mode: 0o600 });
  fs.renameSync(tmpPath, filePath);
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;
  try {
    const expectedBuf = Buffer.from(expectedHex, 'hex');
    const actualBuf = crypto.scryptSync(password, salt, expectedBuf.length);
    if (actualBuf.length !== expectedBuf.length) return false;
    return crypto.timingSafeEqual(actualBuf, expectedBuf);
  } catch {
    return false;
  }
}

export function validatePasswordStrength(password: string): string | null {
  if (typeof password !== 'string') return 'Kata sandi harus berupa teks.';
  if (password.length < 8) {
    return 'Kata sandi minimal terdiri dari 8 karakter.';
  }
  if (password.length > 128) {
    return 'Kata sandi maksimal 128 karakter.';
  }
  if (!/[a-zA-Z]/.test(password) || !/\d/.test(password)) {
    return 'Kata sandi harus mengombinasikan huruf dan angka.';
  }
  return null;
}

const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

export function sanitizeDeep<T>(value: T, depth = 0): T {
  if (depth > 20 || value === null || typeof value !== 'object') {
    return value;
  }
  if (Array.isArray(value)) {
    return value.map((item) => sanitizeDeep(item, depth + 1)) as unknown as T;
  }
  const clean: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    if (FORBIDDEN_KEYS.has(k)) continue;
    clean[k] = sanitizeDeep(v, depth + 1);
  }
  return clean as T;
}

export function isValidSafeId(id: string): boolean {
  return /^[a-zA-Z0-9_-]{3,90}$/.test(id);
}

export function safePathInside(baseDir: string, fileName: string): string | null {
  const resolvedBase = path.resolve(baseDir);
  const resolvedTarget = path.resolve(resolvedBase, fileName);
  if (!resolvedTarget.startsWith(`${resolvedBase}${path.sep}`)) {
    return null;
  }
  return resolvedTarget;
}

function isPrivateIpv4(ip: string): boolean {
  const octets = ip.split('.').map((n) => Number(n));
  if (octets.length !== 4 || octets.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
    return true;
  }
  const [a, b] = octets;
  if (a === 0) return true; // 0.0.0.0/8
  if (a === 10) return true; // 10.0.0.0/8
  if (a === 127) return true; // 127.0.0.0/8 loopback
  if (a === 169 && b === 254) return true; // 169.254.0.0/16 link-local / cloud metadata
  if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12
  if (a === 192 && b === 168) return true; // 192.168.0.0/16
  if (a === 100 && b >= 64 && b <= 127) return true; // 100.64.0.0/10 CGNAT
  if (a >= 224) return true; // multicast / reserved
  return false;
}

export function isPrivateOrReservedIp(ipRaw: string): boolean {
  const ip = ipRaw.trim().toLowerCase();
  if (!ip) return true;
  const ver = net.isIP(ip);
  if (ver === 4) {
    return isPrivateIpv4(ip);
  }
  if (ver === 6) {
    if (ip === '::1' || ip === '::') return true;
    if (ip.startsWith('::ffff:')) {
      return isPrivateIpv4(ip.slice(7));
    }
    if (ip.startsWith('fe80:') || ip.startsWith('fc') || ip.startsWith('fd')) {
      return true;
    }
    return false;
  }
  return true;
}

export async function validateSafeExternalUrl(
  rawUrl: string,
  allowedHosts?: string[],
): Promise<{ ok: true; url: URL } | { ok: false; error: string }> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    return { ok: false, error: 'Format URL tidak valid.' };
  }

  if (parsed.protocol !== 'https:') {
    return {
      ok: false,
      error: 'Demi keamanan, endpoint eksternal wajib menggunakan protokol HTTPS.',
    };
  }

  if (parsed.username || parsed.password) {
    return {
      ok: false,
      error: 'URL tidak boleh menyertakan kredensial pengguna secara langsung.',
    };
  }

  const host = parsed.hostname.toLowerCase();
  if (
    !host ||
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal')
  ) {
    return {
      ok: false,
      error: 'Akses ke alamat jaringan internal atau lokal tidak diizinkan.',
    };
  }

  if (allowedHosts && allowedHosts.length > 0) {
    const hostAllowed = allowedHosts.some(
      (allowed) => host === allowed || host.endsWith(`.${allowed}`),
    );
    if (!hostAllowed) {
      return {
        ok: false,
        error: `Domain "${host}" tidak termasuk dalam daftar host yang diizinkan.`,
      };
    }
  }

  if (net.isIP(host) && isPrivateOrReservedIp(host)) {
    return {
      ok: false,
      error: 'Alamat IP privat/internal tidak diperbolehkan.',
    };
  }

  try {
    const records = await dns.lookup(host, { all: true });
    if (!records.length || records.some((r) => isPrivateOrReservedIp(r.address))) {
      return {
        ok: false,
        error: 'Tujuan jaringan mengarah ke alamat internal yang diblokir.',
      };
    }
  } catch {
    return {
      ok: false,
      error: 'Nama domain tujuan tidak dapat diverifikasi melalui DNS.',
    };
  }

  return { ok: true, url: parsed };
}

export function getClientIp(req: Request): string {
  const raw = req.ip || req.socket?.remoteAddress || 'unknown';
  return raw.replace(/^::ffff:/, '');
}

export function securityHeadersMiddleware(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  res.setHeader('X-XSS-Protection', '0');

  if (req.path.startsWith('/api/')) {
    res.setHeader(
      'Cache-Control',
      'no-store, no-cache, must-revalidate, private',
    );
    res.setHeader('Pragma', 'no-cache');

    const origin = req.headers.origin;
    if (origin) {
      let originAllowed = false;
      try {
        const originUrl = new URL(origin);
        const originHost = originUrl.host.toLowerCase();
        const reqHost = (req.headers.host || '').toLowerCase();
        const forwardedHost = String(req.headers['x-forwarded-host'] || '')
          .split(',')[0]
          .trim()
          .toLowerCase();
        if (
          originHost === reqHost ||
          (forwardedHost && originHost === forwardedHost)
        ) {
          originAllowed = true;
        } else if (process.env.APP_URL) {
          const appUrl = new URL(process.env.APP_URL);
          if (originUrl.origin === appUrl.origin) {
            originAllowed = true;
          }
        }
      } catch {
        originAllowed = false;
      }

      if (!originAllowed) {
        res.status(403).json({
          error: 'Permintaan lintas domain tidak diizinkan.',
        });
        return;
      }

      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    }

    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
  }

  next();
}

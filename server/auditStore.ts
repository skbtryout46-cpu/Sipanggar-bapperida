import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { AuditLogEntry, AuditStatus, UserRole } from '../src/types/budget.ts';
import {
  SERVER_DATA_DIR,
  ensureDirSecure,
  writeFileAtomicSecure,
} from './security.ts';

const AUDIT_FILE = path.join(SERVER_DATA_DIR, 'audit-log.json');
const MAX_AUDIT_ENTRIES = 2000;

let auditLogsCache: AuditLogEntry[] | null = null;

function loadAuditLogs(): AuditLogEntry[] {
  if (auditLogsCache) return auditLogsCache;
  ensureDirSecure(SERVER_DATA_DIR);
  try {
    if (fs.existsSync(AUDIT_FILE)) {
      const raw = fs.readFileSync(AUDIT_FILE, 'utf8');
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        auditLogsCache = parsed;
        return auditLogsCache;
      }
    }
  } catch {
    // Abaikan jika file baru / rusak dan mulai log baru
  }
  auditLogsCache = [];
  return auditLogsCache;
}

function saveAuditLogs(entries: AuditLogEntry[]): void {
  auditLogsCache = entries.slice(0, MAX_AUDIT_ENTRIES);
  writeFileAtomicSecure(AUDIT_FILE, JSON.stringify(auditLogsCache, null, 2));
}

export interface AppendAuditInput {
  userId?: string;
  username?: string;
  namaLengkap?: string;
  role?: UserRole | 'anonim';
  action: string;
  target: string;
  status: AuditStatus;
  ipAddress: string;
  detail: string;
}

export function appendAuditLog(input: AppendAuditInput): AuditLogEntry {
  const existing = loadAuditLogs();
  const entry: AuditLogEntry = {
    id: `aud-${Date.now()}-${crypto.randomBytes(4).toString('hex')}`,
    timestamp: new Date().toISOString(),
    userId: input.userId || 'anon',
    username: input.username || 'anonim',
    namaLengkap: input.namaLengkap || 'Pengguna Tidak Terautentikasi',
    role: input.role || 'anonim',
    action: input.action,
    target: input.target,
    status: input.status,
    ipAddress: input.ipAddress || 'unknown',
    detail: input.detail.slice(0, 400),
  };

  saveAuditLogs([entry, ...existing]);
  return entry;
}

export function listAuditLogs(options?: {
  action?: string;
  status?: AuditStatus;
  limit?: number;
}): AuditLogEntry[] {
  const all = loadAuditLogs();
  const filtered = all.filter((item) => {
    if (options?.action && options.action !== 'ALL' && item.action !== options.action) {
      return false;
    }
    if (options?.status && item.status !== options.status) {
      return false;
    }
    return true;
  });
  const limit = Math.min(Math.max(options?.limit ?? 200, 1), 1000);
  return filtered.slice(0, limit);
}

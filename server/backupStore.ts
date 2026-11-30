import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { BackupRecordMeta } from '../src/types/budget.ts';
import {
  SERVER_DATA_DIR,
  ensureDirSecure,
  isValidSafeId,
  safePathInside,
  sanitizeDeep,
  writeFileAtomicSecure,
} from './security.ts';
import {
  type ServerWorkspaceState,
  getWorkspaceState,
  saveWorkspaceState,
} from './workspaceStore.ts';

const BACKUP_DIR = path.join(SERVER_DATA_DIR, 'backups');
const MAX_BACKUPS_RETAINED = 25;
const PERIODIC_INTERVAL_MS = 30 * 60 * 1000; // 30 menit

interface BackupEnvelope {
  meta: BackupRecordMeta;
  payload: {
    snapshots: ServerWorkspaceState['snapshots'];
    activeSnapshotId: string;
    importHistory: ServerWorkspaceState['importHistory'];
    settings: Omit<ServerWorkspaceState['settings'], 'remoteApiToken'> & {
      remoteApiToken: '';
    };
  };
}

function computePayloadChecksum(payload: BackupEnvelope['payload']): string {
  return crypto
    .createHash('sha256')
    .update(JSON.stringify(payload))
    .digest('hex');
}

function pruneOldBackups(): void {
  ensureDirSecure(BACKUP_DIR);
  const all = listBackups();
  if (all.length <= MAX_BACKUPS_RETAINED) return;

  const toDelete = all.slice(MAX_BACKUPS_RETAINED);
  for (const item of toDelete) {
    const filePath = safePathInside(BACKUP_DIR, `${item.id}.json`);
    if (filePath && fs.existsSync(filePath)) {
      try {
        fs.unlinkSync(filePath);
      } catch {
        // Abaikan kegagalan hapus file cadangan lama
      }
    }
  }
}

export function createBackup(
  trigger: BackupRecordMeta['trigger'],
  createdBy: string,
  note: string,
): BackupRecordMeta {
  ensureDirSecure(BACKUP_DIR);
  const state = getWorkspaceState();
  const activeSnap =
    state.snapshots.find((s) => s.id === state.activeSnapshotId) || state.snapshots[0];

  // Jangan pernah menuliskan token API rahasia ke dalam arsip backup
  const payload: BackupEnvelope['payload'] = {
    snapshots: state.snapshots,
    activeSnapshotId: state.activeSnapshotId,
    importHistory: state.importHistory,
    settings: {
      ...state.settings,
      remoteApiToken: '',
    },
  };

  const checksumSha256 = computePayloadChecksum(payload);
  const now = new Date();
  const id = `bkp-${now.toISOString().replace(/[-:.TZ]/g, '').slice(0, 14)}-${crypto
    .randomBytes(3)
    .toString('hex')}`;

  const prelimMeta: BackupRecordMeta = {
    id,
    createdAt: now.toISOString(),
    trigger,
    createdBy,
    snapshotCount: state.snapshots.length,
    activeSnapshotId: state.activeSnapshotId,
    tahunAnggaran: activeSnap?.tahunAnggaran ?? 2026,
    checksumSha256,
    sizeBytes: 0,
    note,
  };

  const envelope: BackupEnvelope = { meta: prelimMeta, payload };
  const serializedPrelim = JSON.stringify(envelope, null, 2);
  envelope.meta.sizeBytes = Buffer.byteLength(serializedPrelim, 'utf8');

  const finalSerialized = JSON.stringify(envelope, null, 2);
  const targetPath = safePathInside(BACKUP_DIR, `${id}.json`);
  if (!targetPath) {
    throw new Error('Lokasi penyimpanan backup tidak valid.');
  }
  writeFileAtomicSecure(targetPath, finalSerialized);
  pruneOldBackups();

  return envelope.meta;
}

export function listBackups(): BackupRecordMeta[] {
  ensureDirSecure(BACKUP_DIR);
  const files = fs
    .readdirSync(BACKUP_DIR)
    .filter((f) => f.endsWith('.json') && isValidSafeId(f.slice(0, -5)));

  const items: BackupRecordMeta[] = [];
  for (const file of files) {
    const filePath = safePathInside(BACKUP_DIR, file);
    if (!filePath) continue;
    try {
      const raw = fs.readFileSync(filePath, 'utf8');
      const parsed = JSON.parse(raw) as Partial<BackupEnvelope>;
      if (parsed.meta && parsed.meta.id) {
        items.push(parsed.meta);
      }
    } catch {
      // Lewati berkas backup yang tidak terbaca
    }
  }

  return items.sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  );
}

export function readVerifiedBackup(
  backupId: string,
): { ok: true; envelope: BackupEnvelope; rawJson: string } | { ok: false; error: string } {
  if (!isValidSafeId(backupId)) {
    return { ok: false, error: 'ID backup tidak valid.' };
  }
  const filePath = safePathInside(BACKUP_DIR, `${backupId}.json`);
  if (!filePath || !fs.existsSync(filePath)) {
    return { ok: false, error: 'Berkas backup tidak ditemukan.' };
  }

  try {
    const rawJson = fs.readFileSync(filePath, 'utf8');
    const parsed = sanitizeDeep(JSON.parse(rawJson)) as Partial<BackupEnvelope>;
    if (!parsed.meta || !parsed.payload) {
      return { ok: false, error: 'Struktur berkas backup tidak lengkap.' };
    }
    const expectedChecksum = computePayloadChecksum(parsed.payload);
    if (expectedChecksum !== parsed.meta.checksumSha256) {
      return {
        ok: false,
        error: 'Verifikasi integritas SHA-256 backup gagal (berkas terindikasi berubah/rusak).',
      };
    }
    return { ok: true, envelope: parsed as BackupEnvelope, rawJson };
  } catch {
    return { ok: false, error: 'Gagal membaca berkas backup.' };
  }
}

export function restoreFromBackup(
  backupId: string,
  restoredBy: string,
): { ok: true; meta: BackupRecordMeta; state: ServerWorkspaceState } | { ok: false; error: string } {
  const verified = readVerifiedBackup(backupId);
  if (!verified.ok) {
    return { ok: false, error: verified.error };
  }

  // Buat backup pengaman sebelum pemulihan
  createBackup(
    'pra_perubahan',
    restoredBy,
    `Backup otomatis sebelum pemulihan dari ${backupId}`,
  );

  const current = getWorkspaceState();
  const payload = verified.envelope.payload;
  if (!Array.isArray(payload.snapshots) || payload.snapshots.length === 0) {
    return { ok: false, error: 'Backup tidak memiliki data snapshot anggaran.' };
  }

  const nextState: ServerWorkspaceState = {
    snapshots: payload.snapshots,
    activeSnapshotId: payload.activeSnapshotId || payload.snapshots[0].id,
    importHistory: Array.isArray(payload.importHistory) ? payload.importHistory : [],
    settings: {
      ...payload.settings,
      remoteApiToken: current.settings.remoteApiToken,
    },
  };

  saveWorkspaceState(nextState);
  return { ok: true, meta: verified.envelope.meta, state: nextState };
}

let schedulerStarted = false;

export function startPeriodicBackupScheduler(onAutoBackup?: (meta: BackupRecordMeta) => void): void {
  if (schedulerStarted) return;
  schedulerStarted = true;

  // Buat backup awal bila folder backup masih kosong
  const existing = listBackups();
  if (existing.length === 0) {
    const initialMeta = createBackup(
      'otomatis_berkala',
      'Sistem SIPANGGAR',
      'Backup awal otomatis saat inisialisasi server',
    );
    onAutoBackup?.(initialMeta);
  }

  const timer = setInterval(() => {
    try {
      const latest = listBackups()[0];
      const latestMs = latest ? new Date(latest.createdAt).getTime() : 0;
      if (Date.now() - latestMs >= PERIODIC_INTERVAL_MS - 10_000) {
        const meta = createBackup(
          'otomatis_berkala',
          'Sistem SIPANGGAR (Terjadwal)',
          'Backup berkala otomatis setiap 30 menit',
        );
        onAutoBackup?.(meta);
      }
    } catch {
      // Abaikan error periodik agar scheduler tetap hidup
    }
  }, PERIODIC_INTERVAL_MS);

  timer.unref();
}

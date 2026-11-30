import fs from 'node:fs';
import path from 'node:path';
import { DEFAULT_APP_SETTINGS } from '../src/config/appConfig.ts';
import type {
  AppSettings,
  BudgetSnapshot,
  ImportHistoryEntry,
  QuarterlySnapshotEntry,
  RekeningItem,
} from '../src/types/budget.ts';
import { INITIAL_IMPORT_HISTORY, INITIAL_SNAPSHOT } from './baselineData.ts';
import {
  SERVER_DATA_DIR,
  ensureDirSecure,
  sanitizeDeep,
  writeFileAtomicSecure,
} from './security.ts';

export interface ServerWorkspaceState {
  snapshots: BudgetSnapshot[];
  activeSnapshotId: string;
  importHistory: ImportHistoryEntry[];
  settings: AppSettings;
}

const WORKSPACE_FILE = path.join(SERVER_DATA_DIR, 'workspace.json');

let workspaceCache: ServerWorkspaceState | null = null;

function createBaselineWorkspace(): ServerWorkspaceState {
  const envToken = (process.env.REMOTE_API_TOKEN || '').trim();
  return sanitizeDeep({
    snapshots: [INITIAL_SNAPSHOT],
    activeSnapshotId: INITIAL_SNAPSHOT.id,
    importHistory: INITIAL_IMPORT_HISTORY,
    settings: {
      ...DEFAULT_APP_SETTINGS,
      remoteApiToken: envToken,
    },
  });
}

export function getWorkspaceState(): ServerWorkspaceState {
  if (workspaceCache) return workspaceCache;
  ensureDirSecure(SERVER_DATA_DIR);
  try {
    if (fs.existsSync(WORKSPACE_FILE)) {
      const raw = fs.readFileSync(WORKSPACE_FILE, 'utf8');
      const parsed = sanitizeDeep(JSON.parse(raw)) as Partial<ServerWorkspaceState>;
      if (
        Array.isArray(parsed.snapshots) &&
        parsed.snapshots.length > 0 &&
        typeof parsed.activeSnapshotId === 'string'
      ) {
        const activeValid = parsed.snapshots.some(
          (s) => s.id === parsed.activeSnapshotId,
        );
        workspaceCache = {
          snapshots: parsed.snapshots,
          activeSnapshotId: activeValid
            ? parsed.activeSnapshotId
            : parsed.snapshots[0].id,
          importHistory: Array.isArray(parsed.importHistory)
            ? parsed.importHistory
            : INITIAL_IMPORT_HISTORY,
          settings: {
            ...DEFAULT_APP_SETTINGS,
            ...(parsed.settings || {}),
          },
        };
        return workspaceCache;
      }
    }
  } catch {
    // Fallback ke baseline resmi jika file belum ada atau tidak valid
  }

  workspaceCache = createBaselineWorkspace();
  saveWorkspaceState(workspaceCache);
  return workspaceCache;
}

export function saveWorkspaceState(state: ServerWorkspaceState): void {
  const clean = sanitizeDeep(state);
  workspaceCache = clean;
  writeFileAtomicSecure(WORKSPACE_FILE, JSON.stringify(clean, null, 2));
}

export function getSanitizedWorkspaceForClient(): ServerWorkspaceState & {
  baselineSnapshotId: string;
} {
  const state = getWorkspaceState();
  const hasToken = Boolean(state.settings.remoteApiToken?.trim());
  const maskedToken = hasToken ? '••••••••••••' : '';

  return {
    snapshots: state.snapshots,
    activeSnapshotId: state.activeSnapshotId,
    importHistory: state.importHistory,
    baselineSnapshotId: INITIAL_SNAPSHOT.id,
    settings: {
      ...state.settings,
      remoteApiToken: '',
      hasRemoteApiToken: hasToken,
      remoteApiTokenMasked: maskedToken,
    },
  };
}

function validateRekeningItems(items: unknown): RekeningItem[] | null {
  if (!Array.isArray(items) || items.length === 0 || items.length > 10000) {
    return null;
  }
  const cleanItems: RekeningItem[] = [];
  for (const raw of items) {
    if (!raw || typeof raw !== 'object') return null;
    const r = raw as Record<string, unknown>;
    const cleanNum = (val: unknown) => {
      const n = Number(val);
      return Number.isFinite(n) && n >= 0 ? Math.round(n) : 0;
    };
    cleanItems.push({
      id: String(r.id ?? '').slice(0, 120),
      programKode: String(r.programKode ?? '').slice(0, 40),
      programNama: String(r.programNama ?? '').slice(0, 240),
      kegiatanKode: String(r.kegiatanKode ?? '').slice(0, 40),
      kegiatanNama: String(r.kegiatanNama ?? '').slice(0, 240),
      subKegiatanKode: String(r.subKegiatanKode ?? '').slice(0, 50),
      subKegiatanNama: String(r.subKegiatanNama ?? '').slice(0, 260),
      kategoriKode: String(r.kategoriKode ?? '').slice(0, 40),
      kategoriNama: String(r.kategoriNama ?? '').slice(0, 160),
      subKategoriKode: String(r.subKategoriKode ?? '').slice(0, 40),
      subKategoriNama: String(r.subKategoriNama ?? '').slice(0, 160),
      rekeningKode: String(r.rekeningKode ?? '').slice(0, 50),
      uraian: String(r.uraian ?? '').slice(0, 300),
      sumberDana: String(r.sumberDana ?? 'Tanpa Keterangan').slice(0, 120),
      anggaranInduk: cleanNum(r.anggaranInduk),
      anggaranPergeseran2: cleanNum(r.anggaranPergeseran2),
      anggaranPerubahan: cleanNum(r.anggaranPerubahan),
      realisasiSpj: cleanNum(r.realisasiSpj),
    });
  }
  return cleanItems;
}

export function commitSnapshotImport(
  rawSnapshot: unknown,
  rawHistoryEntry: unknown,
  actorName: string,
  actorTitle: string,
): { ok: true; state: ServerWorkspaceState } | { ok: false; error: string } {
  if (!rawSnapshot || typeof rawSnapshot !== 'object' || !rawHistoryEntry || typeof rawHistoryEntry !== 'object') {
    return { ok: false, error: 'Payload snapshot impor tidak valid.' };
  }

  const snapObj = sanitizeDeep(rawSnapshot) as Record<string, unknown>;
  const histObj = sanitizeDeep(rawHistoryEntry) as Record<string, unknown>;
  const items = validateRekeningItems(snapObj.items);
  if (!items) {
    return { ok: false, error: 'Daftar rekening anggaran tidak valid atau kosong.' };
  }

  const tahunAnggaran = Number(snapObj.tahunAnggaran);
  if (!Number.isInteger(tahunAnggaran) || tahunAnggaran < 2020 || tahunAnggaran > 2100) {
    return { ok: false, error: 'Tahun anggaran tidak valid.' };
  }

  const current = getWorkspaceState();
  const snapshotId = `snap-${tahunAnggaran}-${Date.now()}`;
  const nowIso = new Date().toISOString();

  const newSnapshot: BudgetSnapshot = {
    id: snapshotId,
    tahunAnggaran,
    periodeLabel: String(snapObj.periodeLabel || `Tahun Berjalan ${tahunAnggaran}`).slice(0, 120),
    bulanPelaporan: Math.min(12, Math.max(1, Number(snapObj.bulanPelaporan) || 12)),
    triwulan: (['TW1', 'TW2', 'TW3', 'TW4'].includes(String(snapObj.triwulan))
      ? String(snapObj.triwulan)
      : 'TW4') as BudgetSnapshot['triwulan'],
    sumberBerkas: String(snapObj.sumberBerkas || 'Kertas Kerja Excel').slice(0, 220),
    tanggalDiperbarui: nowIso,
    diperbaruiOleh: actorName,
    catatan: String(snapObj.catatan || '').slice(0, 500),
    items,
    quarterlyHistorisLengkap: Boolean(snapObj.quarterlyHistorisLengkap),
    quarterlyData: Array.isArray(snapObj.quarterlyData)
      ? (snapObj.quarterlyData as QuarterlySnapshotEntry[]).slice(0, 4)
      : current.snapshots[0].quarterlyData,
    cashReconciliation: current.snapshots[0]?.cashReconciliation,
  };

  const diffRaw = (histObj.diff || {}) as Record<string, unknown>;
  const historyEntry: ImportHistoryEntry = {
    id: `imp-${Date.now()}`,
    snapshotId,
    namaFile: newSnapshot.sumberBerkas,
    ukuranFileBytes: Math.max(0, Number(histObj.ukuranFileBytes) || 0),
    tahunAnggaran,
    periodeLabel: newSnapshot.periodeLabel,
    tanggalImpor: nowIso,
    olehNama: actorName,
    olehJabatan: actorTitle,
    jumlahBarisValid: items.length,
    jumlahPeringatan: Math.max(0, Number(histObj.jumlahPeringatan) || 0),
    totalPagu: Math.max(0, Number(histObj.totalPagu) || 0),
    totalRealisasi: Math.max(0, Number(histObj.totalRealisasi) || 0),
    diff: {
      itemBaru: Math.max(0, Number(diffRaw.itemBaru) || 0),
      itemBerubah: Math.max(0, Number(diffRaw.itemBerubah) || 0),
      itemTidakBerubah: Math.max(0, Number(diffRaw.itemTidakBerubah) || 0),
      itemHilang: Math.max(0, Number(diffRaw.itemHilang) || 0),
      selisihPagu: Number(diffRaw.selisihPagu) || 0,
      selisihRealisasi: Number(diffRaw.selisihRealisasi) || 0,
      detailPerubahan: Array.isArray(diffRaw.detailPerubahan)
        ? diffRaw.detailPerubahan.slice(0, 100)
        : [],
    },
    catatan: newSnapshot.catatan,
  };

  const nextState: ServerWorkspaceState = {
    ...current,
    snapshots: [newSnapshot, ...current.snapshots].slice(0, 30),
    activeSnapshotId: newSnapshot.id,
    importHistory: [historyEntry, ...current.importHistory].slice(0, 60),
  };

  saveWorkspaceState(nextState);
  return { ok: true, state: nextState };
}

export function selectActiveSnapshot(
  snapshotId: string,
): { ok: true; state: ServerWorkspaceState } | { ok: false; error: string } {
  const current = getWorkspaceState();
  const exists = current.snapshots.some((s) => s.id === snapshotId);
  if (!exists) {
    return { ok: false, error: 'Versi snapshot tidak ditemukan.' };
  }
  const nextState: ServerWorkspaceState = {
    ...current,
    activeSnapshotId: snapshotId,
  };
  saveWorkspaceState(nextState);
  return { ok: true, state: nextState };
}

export function deleteSnapshotById(
  snapshotId: string,
): { ok: true; deletedName: string; state: ServerWorkspaceState } | { ok: false; error: string } {
  const current = getWorkspaceState();
  const target = current.snapshots.find((s) => s.id === snapshotId);
  if (!target) {
    return { ok: false, error: 'Snapshot yang akan dihapus tidak ditemukan.' };
  }
  if (snapshotId === INITIAL_SNAPSHOT.id && current.snapshots.length <= 1) {
    return {
      ok: false,
      error: 'Data baseline resmi terakhir tidak dapat dihapus.',
    };
  }

  const remainingSnapshots = current.snapshots.filter((s) => s.id !== snapshotId);
  const remainingHistory = current.importHistory.filter(
    (h) => h.snapshotId !== snapshotId,
  );
  const safeSnapshots =
    remainingSnapshots.length > 0 ? remainingSnapshots : [INITIAL_SNAPSHOT];
  const safeHistory =
    remainingSnapshots.length > 0 ? remainingHistory : INITIAL_IMPORT_HISTORY;
  const nextActiveId =
    current.activeSnapshotId === snapshotId
      ? safeSnapshots[0].id
      : current.activeSnapshotId;

  const nextState: ServerWorkspaceState = {
    ...current,
    snapshots: safeSnapshots,
    activeSnapshotId: nextActiveId,
    importHistory: safeHistory,
  };
  saveWorkspaceState(nextState);
  return { ok: true, deletedName: target.sumberBerkas, state: nextState };
}

export function updateSnapshotQuarterly(
  snapshotId: string,
  quarterlyData: unknown,
  historisLengkap: boolean,
): { ok: true; state: ServerWorkspaceState } | { ok: false; error: string } {
  if (!Array.isArray(quarterlyData) || quarterlyData.length !== 4) {
    return { ok: false, error: 'Data triwulan harus terdiri dari 4 periode (TW1-TW4).' };
  }
  const current = getWorkspaceState();
  const idx = current.snapshots.findIndex((s) => s.id === snapshotId);
  if (idx === -1) {
    return { ok: false, error: 'Snapshot aktif tidak ditemukan.' };
  }

  const cleanQuarterly = sanitizeDeep(quarterlyData) as QuarterlySnapshotEntry[];
  const nextSnapshots = current.snapshots.map((snap) =>
    snap.id === snapshotId
      ? {
          ...snap,
          quarterlyData: cleanQuarterly,
          quarterlyHistorisLengkap: Boolean(historisLengkap),
        }
      : snap,
  );

  const nextState: ServerWorkspaceState = {
    ...current,
    snapshots: nextSnapshots,
  };
  saveWorkspaceState(nextState);
  return { ok: true, state: nextState };
}

export function updateWorkspaceSettings(
  rawSettings: unknown,
  clearRemoteToken = false,
): { ok: true; state: ServerWorkspaceState } | { ok: false; error: string } {
  if (!rawSettings || typeof rawSettings !== 'object') {
    return { ok: false, error: 'Payload pengaturan tidak valid.' };
  }
  const current = getWorkspaceState();
  const s = sanitizeDeep(rawSettings) as Partial<AppSettings>;

  const ambang = Math.max(
    10,
    Math.min(100, Number(s.ambangRealisasiBaik ?? current.settings.ambangRealisasiBaik) || 75),
  );
  const fase = (
    ['induk', 'pergeseran2', 'perubahan'].includes(String(s.faseAnggaranAktif))
      ? s.faseAnggaranAktif
      : current.settings.faseAnggaranAktif
  ) as AppSettings['faseAnggaranAktif'];

  const storageMode = (
    ['browser_local', 'apps_script', 'rest_api'].includes(String(s.storageMode))
      ? s.storageMode
      : current.settings.storageMode
  ) as AppSettings['storageMode'];

  const incomingToken = typeof s.remoteApiToken === 'string' ? s.remoteApiToken.trim() : '';
  const nextToken = clearRemoteToken
    ? ''
    : incomingToken && !/^•+$/.test(incomingToken)
      ? incomingToken
      : current.settings.remoteApiToken;

  const nextSettings: AppSettings = {
    ambangRealisasiBaik: ambang,
    ambangRealisasiRendahMax: ambang,
    faseAnggaranAktif: fase,
    namaInstansi: String(s.namaInstansi ?? current.settings.namaInstansi).trim().slice(0, 200),
    kabupaten: String(s.kabupaten ?? current.settings.kabupaten).trim().slice(0, 120),
    kepalaBadanNama: String(s.kepalaBadanNama ?? current.settings.kepalaBadanNama).trim().slice(0, 140),
    kepalaBadanNip: String(s.kepalaBadanNip ?? current.settings.kepalaBadanNip).trim().slice(0, 40),
    storageMode,
    remoteEndpointUrl: String(s.remoteEndpointUrl ?? current.settings.remoteEndpointUrl).trim().slice(0, 400),
    remoteApiToken: nextToken,
    lastSyncedAt: s.lastSyncedAt ?? current.settings.lastSyncedAt,
  };

  const nextState: ServerWorkspaceState = {
    ...current,
    settings: nextSettings,
  };
  saveWorkspaceState(nextState);
  return { ok: true, state: nextState };
}

export function resetWorkspaceToOfficialBaseline(): ServerWorkspaceState {
  const current = getWorkspaceState();
  const baseline = createBaselineWorkspace();
  // Pertahankan konfigurasi endpoint/token server kecuali parameter utama dikembalikan ke default
  const nextState: ServerWorkspaceState = {
    ...baseline,
    settings: {
      ...baseline.settings,
      remoteApiToken: current.settings.remoteApiToken,
    },
  };
  saveWorkspaceState(nextState);
  return nextState;
}

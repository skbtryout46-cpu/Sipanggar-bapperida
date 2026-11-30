import {
  AppSettings,
  BudgetPhase,
  BudgetSnapshot,
  ImportHistoryEntry,
  RekeningItem,
  RemotePullResult,
  StorageStatusInfo,
} from '../types/budget';
import { DEFAULT_APP_SETTINGS } from '../config/appConfig';
import { INITIAL_IMPORT_HISTORY, INITIAL_SNAPSHOT } from '../data/initialSnapshot';
import { computeSnapshotDiff, summarizeGlobals } from '../utils/budgetAnalytics';
import { parseSpreadsheetFromUrl } from '../utils/excelParser';

const STORAGE_KEYS = {
  SNAPSHOTS: 'sipanggar_snapshots_v1',
  ACTIVE_SNAPSHOT_ID: 'sipanggar_active_snapshot_id_v1',
  IMPORT_HISTORY: 'sipanggar_import_history_v1',
  SETTINGS: 'sipanggar_settings_v1',
  USER: 'sipanggar_active_user_v1',
};

export interface PersistedWorkspaceState {
  snapshots: BudgetSnapshot[];
  activeSnapshotId: string;
  importHistory: ImportHistoryEntry[];
  settings: AppSettings;
}

export const GOOGLE_APPS_SCRIPT_TEMPLATE = `// Tempel kode ini di Google Spreadsheet -> Ekstensi -> Apps Script
// Lalu klik: Terapkan -> Deployment baru -> Jenis: Aplikasi Web
// Akses: "Siapa saja" (Anyone), Jalankan sebagai: "Saya" (Me)

const SHEET_NAME = '_SIPANGGAR_SYNC';
const CHUNK_SIZE = 40000;
const API_TOKEN = ''; // Opsional: samakan dengan Token di menu Pengaturan SIPANGGAR

function getOrCreateSyncSheet() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(SHEET_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(SHEET_NAME);
    sheet.hideSheet();
  }
  return sheet;
}

function jsonOut(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function doGet(e) {
  try {
    const token = (e && e.parameter && e.parameter.token) || '';
    if (API_TOKEN && token !== API_TOKEN) {
      return jsonOut({ ok: false, error: 'Token tidak valid' });
    }
    const sheet = getOrCreateSyncSheet();
    const lastRow = sheet.getLastRow();
    if (lastRow < 1) {
      return jsonOut({ ok: true, snapshot: null, importHistory: [] });
    }
    const values = sheet.getRange(1, 1, lastRow, 1).getValues();
    const rawJson = values.map(function (r) { return r[0] || ''; }).join('');
    if (!rawJson) {
      return jsonOut({ ok: true, snapshot: null, importHistory: [] });
    }
    const payload = JSON.parse(rawJson);
    return jsonOut({
      ok: true,
      snapshot: payload.snapshot || null,
      importHistory: payload.importHistory || [],
      updatedAt: payload.updatedAt || null
    });
  } catch (err) {
    return jsonOut({ ok: false, error: String(err) });
  }
}

function doPost(e) {
  try {
    const body = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    if (API_TOKEN && body.token !== API_TOKEN) {
      return jsonOut({ ok: false, error: 'Token tidak valid' });
    }
    if (!body.snapshot) {
      return jsonOut({ ok: false, error: 'Payload snapshot kosong' });
    }
    const payload = JSON.stringify({
      snapshot: body.snapshot,
      importHistory: body.importHistory || [],
      updatedAt: new Date().toISOString()
    });

    const chunks = [];
    for (let i = 0; i < payload.length; i += CHUNK_SIZE) {
      chunks.push([payload.slice(i, i + CHUNK_SIZE)]);
    }

    const sheet = getOrCreateSyncSheet();
    sheet.clearContents();
    if (chunks.length > 0) {
      sheet.getRange(1, 1, chunks.length, 1).setValues(chunks);
    }
    return jsonOut({ ok: true, chunks: chunks.length });
  } catch (err) {
    return jsonOut({ ok: false, error: String(err) });
  }
}`;

export function extractSyncConfigFromUrl(): {
  storageMode: AppSettings['storageMode'];
  remoteEndpointUrl: string;
} | null {
  if (typeof window === 'undefined') return null;
  try {
    const url = new URL(window.location.href);
    const params = url.searchParams;

    let modeParam = params.get('sync_mode') as AppSettings['storageMode'] | null;
    let endpointParam = params.get('sync_url');

    if (!endpointParam && params.get('gsheet')) {
      modeParam = 'google_sheet_csv';
      endpointParam = params.get('gsheet');
    } else if (!endpointParam && params.get('apps_script')) {
      modeParam = 'apps_script';
      endpointParam = params.get('apps_script');
    }

    if (!endpointParam) return null;

    const cleanEndpoint = endpointParam.trim();
    if (!/^https?:\/\//i.test(cleanEndpoint)) return null;

    const validModes: AppSettings['storageMode'][] = [
      'google_sheet_csv',
      'apps_script',
      'rest_api',
    ];
    const resolvedMode: AppSettings['storageMode'] =
      modeParam && validModes.includes(modeParam)
        ? modeParam
        : /script\.google\.com/i.test(cleanEndpoint)
          ? 'apps_script'
          : 'google_sheet_csv';

    params.delete('sync_mode');
    params.delete('sync_url');
    params.delete('gsheet');
    params.delete('apps_script');

    const cleanedSearch = params.toString();
    const nextUrl = `${url.pathname}${cleanedSearch ? `?${cleanedSearch}` : ''}${url.hash}`;
    window.history.replaceState({}, '', nextUrl);

    return {
      storageMode: resolvedMode,
      remoteEndpointUrl: cleanEndpoint,
    };
  } catch {
    return null;
  }
}

export function buildShareableSyncUrl(settings: AppSettings): string {
  if (typeof window === 'undefined') return '';
  const endpoint = settings.remoteEndpointUrl.trim();
  if (!endpoint || settings.storageMode === 'browser_local') return '';
  const url = new URL(window.location.origin + window.location.pathname);
  url.searchParams.set('sync_mode', settings.storageMode);
  url.searchParams.set('sync_url', endpoint);
  return url.toString();
}

export function computeItemsSignature(items: RekeningItem[]): string {
  let sumInduk = 0;
  let sumPerg2 = 0;
  let sumPerub = 0;
  let sumSpj = 0;
  let hash = 2166136261;

  for (let i = 0; i < items.length; i++) {
    const it = items[i];
    sumInduk += it.anggaranInduk || 0;
    sumPerg2 += it.anggaranPergeseran2 || 0;
    sumPerub += it.anggaranPerubahan || 0;
    sumSpj += it.realisasiSpj || 0;
    const rowKey = `${it.subKegiatanKode}|${it.rekeningKode}|${it.uraian}|${it.anggaranInduk}|${it.anggaranPergeseran2}|${it.anggaranPerubahan}|${it.realisasiSpj}`;
    for (let j = 0; j < rowKey.length; j++) {
      hash ^= rowKey.charCodeAt(j);
      hash = Math.imul(hash, 16777619);
    }
  }

  return `${items.length}:${sumInduk}:${sumPerg2}:${sumPerub}:${sumSpj}:${hash >>> 0}`;
}

export function loadWorkspaceState(): PersistedWorkspaceState {
  const urlSyncOverride = extractSyncConfigFromUrl();

  try {
    localStorage.removeItem(STORAGE_KEYS.USER);
    const rawSnapshots = localStorage.getItem(STORAGE_KEYS.SNAPSHOTS);
    const rawActiveId = localStorage.getItem(STORAGE_KEYS.ACTIVE_SNAPSHOT_ID);
    const rawHistory = localStorage.getItem(STORAGE_KEYS.IMPORT_HISTORY);
    const rawSettings = localStorage.getItem(STORAGE_KEYS.SETTINGS);

    const parsedSnapshots: BudgetSnapshot[] = rawSnapshots
      ? JSON.parse(rawSnapshots)
      : [INITIAL_SNAPSHOT];
    const validSnapshots = (
      Array.isArray(parsedSnapshots) && parsedSnapshots.length > 0
        ? parsedSnapshots
        : [INITIAL_SNAPSHOT]
    ).map((s) => {
      const migratedUser =
        s.diperbaruiOleh === 'Yohanes Bosco Mite, SE'
          ? INITIAL_SNAPSHOT.diperbaruiOleh
          : s.diperbaruiOleh;
      if (s.id === 'snap-2025-tw4') {
        return {
          ...s,
          id: INITIAL_SNAPSHOT.id,
          tahunAnggaran: 2026,
          periodeLabel: INITIAL_SNAPSHOT.periodeLabel,
          tanggalDiperbarui: INITIAL_SNAPSHOT.tanggalDiperbarui,
          diperbaruiOleh: migratedUser,
          catatan: INITIAL_SNAPSHOT.catatan,
        };
      }
      if (s.tahunAnggaran === 2025) {
        return {
          ...s,
          tahunAnggaran: 2026,
          diperbaruiOleh: migratedUser,
        };
      }
      return { ...s, diperbaruiOleh: migratedUser };
    });

    const normalizedActiveId =
      rawActiveId === 'snap-2025-tw4' ? INITIAL_SNAPSHOT.id : rawActiveId;
    const activeSnapshotId =
      normalizedActiveId && validSnapshots.some((s) => s.id === normalizedActiveId)
        ? normalizedActiveId
        : validSnapshots[0].id;

    const parsedHistory: ImportHistoryEntry[] = rawHistory
      ? JSON.parse(rawHistory)
      : INITIAL_IMPORT_HISTORY;
    const normalizedHistory = (
      Array.isArray(parsedHistory) ? parsedHistory : INITIAL_IMPORT_HISTORY
    ).map((h) => {
      const migratedOleh =
        h.olehNama === 'Yohanes Bosco Mite, SE'
          ? INITIAL_IMPORT_HISTORY[0].olehNama
          : h.olehNama;
      if (h.id === 'imp-initial-2025-tw4') {
        return {
          ...h,
          id: INITIAL_IMPORT_HISTORY[0].id,
          snapshotId: INITIAL_SNAPSHOT.id,
          namaFile: INITIAL_IMPORT_HISTORY[0].namaFile,
          tahunAnggaran: 2026,
          periodeLabel: INITIAL_IMPORT_HISTORY[0].periodeLabel,
          tanggalImpor: INITIAL_IMPORT_HISTORY[0].tanggalImpor,
          olehNama: migratedOleh,
          catatan: INITIAL_IMPORT_HISTORY[0].catatan,
        };
      }
      return {
        ...h,
        snapshotId: h.snapshotId === 'snap-2025-tw4' ? INITIAL_SNAPSHOT.id : h.snapshotId,
        tahunAnggaran: h.tahunAnggaran === 2025 ? 2026 : h.tahunAnggaran,
        olehNama: migratedOleh,
      };
    });

    let settings: AppSettings = rawSettings
      ? { ...DEFAULT_APP_SETTINGS, ...JSON.parse(rawSettings) }
      : DEFAULT_APP_SETTINGS;

    // Jika mode masih browser_local namun env default menyediakan endpoint cloud, pakai default env
    if (
      settings.storageMode === 'browser_local' &&
      !settings.remoteEndpointUrl &&
      DEFAULT_APP_SETTINGS.storageMode !== 'browser_local' &&
      DEFAULT_APP_SETTINGS.remoteEndpointUrl
    ) {
      settings = {
        ...settings,
        storageMode: DEFAULT_APP_SETTINGS.storageMode,
        remoteEndpointUrl: DEFAULT_APP_SETTINGS.remoteEndpointUrl,
      };
    }

    if (urlSyncOverride) {
      settings = {
        ...settings,
        storageMode: urlSyncOverride.storageMode,
        remoteEndpointUrl: urlSyncOverride.remoteEndpointUrl,
      };
    }

    const state: PersistedWorkspaceState = {
      snapshots: validSnapshots,
      activeSnapshotId,
      importHistory: normalizedHistory,
      settings,
    };

    if (urlSyncOverride) {
      saveWorkspaceState(state);
    }

    return state;
  } catch {
    const fallbackSettings = urlSyncOverride
      ? {
          ...DEFAULT_APP_SETTINGS,
          storageMode: urlSyncOverride.storageMode,
          remoteEndpointUrl: urlSyncOverride.remoteEndpointUrl,
        }
      : DEFAULT_APP_SETTINGS;

    return {
      snapshots: [INITIAL_SNAPSHOT],
      activeSnapshotId: INITIAL_SNAPSHOT.id,
      importHistory: INITIAL_IMPORT_HISTORY,
      settings: fallbackSettings,
    };
  }
}

export function saveWorkspaceState(state: PersistedWorkspaceState): void {
  try {
    localStorage.setItem(STORAGE_KEYS.SNAPSHOTS, JSON.stringify(state.snapshots));
    localStorage.setItem(STORAGE_KEYS.ACTIVE_SNAPSHOT_ID, state.activeSnapshotId);
    localStorage.setItem(STORAGE_KEYS.IMPORT_HISTORY, JSON.stringify(state.importHistory));
    localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(state.settings));
  } catch {
    // Abaikan jika kuota penyimpanan browser penuh
  }
}

export function resetWorkspaceToBaseline(): PersistedWorkspaceState {
  const baseline: PersistedWorkspaceState = {
    snapshots: [INITIAL_SNAPSHOT],
    activeSnapshotId: INITIAL_SNAPSHOT.id,
    importHistory: INITIAL_IMPORT_HISTORY,
    settings: DEFAULT_APP_SETTINGS,
  };
  saveWorkspaceState(baseline);
  return baseline;
}

export function getStorageStatusInfo(settings: AppSettings): StorageStatusInfo {
  const hasEndpoint = Boolean(settings.remoteEndpointUrl.trim());
  if (settings.storageMode === 'google_sheet_csv' && hasEndpoint) {
    return {
      isPermanentCloud: true,
      mode: 'google_sheet_csv',
      label: 'Sinkronisasi Lintas Perangkat (Google Spreadsheet CSV)',
      detail: 'Data otomatis ditarik langsung dari Google Spreadsheet instansi setiap kali dibuka.',
    };
  }
  if (settings.storageMode === 'apps_script' && hasEndpoint) {
    return {
      isPermanentCloud: true,
      mode: 'apps_script',
      label: 'Sinkronisasi 2-Arah (Google Apps Script)',
      detail: 'Pembaruan otomatis dikirim dan ditarik antar perangkat melalui Google Spreadsheet.',
    };
  }
  if (settings.storageMode === 'rest_api' && hasEndpoint) {
    return {
      isPermanentCloud: true,
      mode: 'rest_api',
      label: 'Terhubung ke REST API Backend',
      detail: `Endpoint aktif: ${settings.remoteEndpointUrl}.`,
    };
  }
  return {
    isPermanentCloud: false,
    mode: 'browser_local',
    label: 'Penyimpanan Lokal Perangkat Ini (LocalStorage)',
    detail:
      'Data saat ini hanya tersimpan di browser ini. Aktifkan sinkronisasi Google Spreadsheet di menu Pengaturan agar terbaca di semua perangkat.',
  };
}

export async function pullLatestFromRemote(
  settings: AppSettings,
  currentSnapshot: BudgetSnapshot,
  phase: BudgetPhase,
  syncedByLabel = 'Sinkronisasi Google Spreadsheet',
): Promise<RemotePullResult> {
  const url = settings.remoteEndpointUrl.trim();
  if (!url || settings.storageMode === 'browser_local') {
    return {
      status: 'error',
      message: 'Sumber sinkronisasi lintas perangkat belum dikonfigurasi.',
    };
  }

  const nowIso = new Date().toISOString();

  if (settings.storageMode === 'google_sheet_csv') {
    const { result, sourceLabel, byteLength } = await parseSpreadsheetFromUrl(url, {
      cacheBust: true,
    });

    if (result.errors.length > 0 || result.items.length === 0) {
      return {
        status: 'error',
        message:
          result.errors[0] ||
          'Google Spreadsheet belum mengembalikan baris rekening belanja yang valid.',
      };
    }

    const incomingSig = computeItemsSignature(result.items);
    const currentSig = computeItemsSignature(currentSnapshot.items);

    if (incomingSig === currentSig) {
      return {
        status: 'up_to_date',
        message: 'Data sudah paling baru sesuai Google Spreadsheet.',
        syncedAt: nowIso,
      };
    }

    const totals = summarizeGlobals(result.items, phase);
    const diff = computeSnapshotDiff(currentSnapshot, result.items, phase);
    const now = new Date();
    const tahun = currentSnapshot.tahunAnggaran;
    const snapshotId = `snap-gsheet-${tahun}-${Date.now()}`;
    const periodeLabel = `Tahun Berjalan ${tahun}`;

    const newSnapshot: BudgetSnapshot = {
      id: snapshotId,
      tahunAnggaran: tahun,
      periodeLabel,
      bulanPelaporan: now.getMonth() + 1,
      triwulan: 'TW4',
      sumberBerkas: sourceLabel,
      tanggalDiperbarui: nowIso,
      diperbaruiOleh: syncedByLabel,
      catatan: `Sinkronisasi otomatis Google Spreadsheet (${result.items.length} rekening belanja).`,
      items: result.items,
      quarterlyHistorisLengkap: false,
      quarterlyData: [
        {
          triwulan: 'TW1',
          label: 'Triwulan I',
          rentangBulan: 'Januari – Maret',
          paguTarget: Math.round(totals.paguAktif * 0.25),
          realisasiBulanBerjalan: null,
          realisasiKumulatif: null,
          tervalidasi: false,
        },
        {
          triwulan: 'TW2',
          label: 'Triwulan II',
          rentangBulan: 'April – Juni',
          paguTarget: Math.round(totals.paguAktif * 0.25),
          realisasiBulanBerjalan: null,
          realisasiKumulatif: null,
          tervalidasi: false,
        },
        {
          triwulan: 'TW3',
          label: 'Triwulan III',
          rentangBulan: 'Juli – September',
          paguTarget: Math.round(totals.paguAktif * 0.25),
          realisasiBulanBerjalan: null,
          realisasiKumulatif: null,
          tervalidasi: false,
        },
        {
          triwulan: 'TW4',
          label: 'Triwulan IV',
          rentangBulan: 'Oktober – Desember',
          paguTarget: totals.paguAktif,
          realisasiBulanBerjalan: null,
          realisasiKumulatif: totals.realisasi,
          tervalidasi: true,
        },
      ],
      cashReconciliation: currentSnapshot.cashReconciliation,
    };

    const historyEntry: ImportHistoryEntry = {
      id: `imp-gsheet-${Date.now()}`,
      snapshotId,
      namaFile: sourceLabel,
      ukuranFileBytes: byteLength,
      tahunAnggaran: tahun,
      periodeLabel,
      tanggalImpor: nowIso,
      olehNama: syncedByLabel,
      olehJabatan: 'Sinkronisasi Lintas Perangkat',
      jumlahBarisValid: result.items.length,
      jumlahPeringatan: result.warnings.length,
      totalPagu: totals.paguAktif,
      totalRealisasi: totals.realisasi,
      diff,
      catatan: newSnapshot.catatan,
    };

    return {
      status: 'updated',
      message: `Berhasil menyinkronkan ${result.items.length} baris rekening terbaru dari Google Spreadsheet.`,
      syncedAt: nowIso,
      snapshot: newSnapshot,
      historyEntry,
    };
  }

  // Mode apps_script atau rest_api (GET snapshot)
  try {
    const separator = url.includes('?') ? '&' : '?';
    const tokenQuery =
      settings.storageMode === 'apps_script' && settings.remoteApiToken.trim()
        ? `&token=${encodeURIComponent(settings.remoteApiToken.trim())}`
        : '';
    const pullUrl = `${url}${separator}action=get_snapshot${tokenQuery}&_cb=${Date.now()}`;

    const headers: Record<string, string> = {};
    if (settings.storageMode === 'rest_api' && settings.remoteApiToken.trim()) {
      headers['Authorization'] = `Bearer ${settings.remoteApiToken.trim()}`;
    }

    const res = await fetch(pullUrl, {
      method: 'GET',
      headers,
      cache: 'no-store',
    });

    if (!res.ok) {
      return {
        status: 'error',
        message: `Endpoint mengembalikan status HTTP ${res.status} (${res.statusText}).`,
      };
    }

    const data = (await res.json()) as {
      ok?: boolean;
      error?: string;
      snapshot?: BudgetSnapshot | null;
      importHistory?: ImportHistoryEntry[];
    };

    if (data && data.ok === false) {
      return {
        status: 'error',
        message: data.error || 'Endpoint cloud menolak permintaan sinkronisasi.',
      };
    }

    const remoteSnapshot = data?.snapshot;
    if (
      !remoteSnapshot ||
      !Array.isArray(remoteSnapshot.items) ||
      remoteSnapshot.items.length === 0
    ) {
      return {
        status: 'up_to_date',
        message: 'Belum ada snapshot tersimpan di cloud. Gunakan data lokal saat ini.',
        syncedAt: nowIso,
      };
    }

    const remoteSig = computeItemsSignature(remoteSnapshot.items);
    const localSig = computeItemsSignature(currentSnapshot.items);

    if (
      remoteSnapshot.id === currentSnapshot.id &&
      remoteSnapshot.tanggalDiperbarui === currentSnapshot.tanggalDiperbarui &&
      remoteSig === localSig
    ) {
      return {
        status: 'up_to_date',
        message: 'Data perangkat ini sudah sinkron dengan versi terbaru di cloud.',
        syncedAt: nowIso,
      };
    }

    return {
      status: 'updated',
      message: `Data terbaru berhasil ditarik (${remoteSnapshot.sumberBerkas}).`,
      syncedAt: nowIso,
      snapshot: remoteSnapshot,
      importHistory: Array.isArray(data.importHistory) ? data.importHistory : undefined,
    };
  } catch (err) {
    return {
      status: 'error',
      message:
        err instanceof Error
          ? `Gagal menarik data sinkronisasi: ${err.message}`
          : 'Gagal menarik data sinkronisasi dari endpoint.',
    };
  }
}

export async function syncSnapshotToRemote(
  snapshot: BudgetSnapshot,
  settings: AppSettings,
  importHistory?: ImportHistoryEntry[],
): Promise<{ ok: boolean; message: string }> {
  const url = settings.remoteEndpointUrl.trim();
  if (!url || settings.storageMode === 'browser_local') {
    return {
      ok: false,
      message: 'URL endpoint sinkronisasi belum dikonfigurasi pada menu Pengaturan.',
    };
  }

  if (settings.storageMode === 'google_sheet_csv') {
    return {
      ok: true,
      message:
        'Mode Google Spreadsheet (Live CSV) aktif. Perubahan di Google Sheets otomatis ditarik ke semua perangkat.',
    };
  }

  try {
    const isAppsScript = settings.storageMode === 'apps_script';
    const headers: Record<string, string> = {
      // text/plain menghindarkan preflight CORS OPTIONS pada Google Apps Script Web App
      'Content-Type': isAppsScript
        ? 'text/plain;charset=utf-8'
        : 'application/json',
    };
    if (!isAppsScript && settings.remoteApiToken.trim()) {
      headers['Authorization'] = `Bearer ${settings.remoteApiToken.trim()}`;
    }

    const res = await fetch(url, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        action: 'save_snapshot',
        token: isAppsScript ? settings.remoteApiToken.trim() || undefined : undefined,
        snapshot,
        importHistory,
      }),
    });

    if (!res.ok) {
      return {
        ok: false,
        message: `Server mengembalikan status ${res.status} (${res.statusText}).`,
      };
    }

    return {
      ok: true,
      message: 'Snapshot berhasil dikirim ke Google Spreadsheet / Cloud untuk dibaca perangkat lain.',
    };
  } catch (err) {
    return {
      ok: false,
      message:
        err instanceof Error
          ? `Gagal menghubungi endpoint: ${err.message}`
          : 'Gagal menghubungi endpoint remote.',
    };
  }
}

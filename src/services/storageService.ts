import {
  AppSettings,
  BudgetSnapshot,
  ImportHistoryEntry,
  StorageStatusInfo,
  UserAccount,
} from '../types/budget';
import { DEFAULT_APP_SETTINGS, PREDEFINED_USERS } from '../config/appConfig';
import { INITIAL_IMPORT_HISTORY, INITIAL_SNAPSHOT } from '../data/initialSnapshot';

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

export function loadWorkspaceState(): PersistedWorkspaceState {
  try {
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

    const settings: AppSettings = rawSettings
      ? { ...DEFAULT_APP_SETTINGS, ...JSON.parse(rawSettings) }
      : DEFAULT_APP_SETTINGS;

    return {
      snapshots: validSnapshots,
      activeSnapshotId,
      importHistory: normalizedHistory,
      settings,
    };
  } catch {
    return {
      snapshots: [INITIAL_SNAPSHOT],
      activeSnapshotId: INITIAL_SNAPSHOT.id,
      importHistory: INITIAL_IMPORT_HISTORY,
      settings: DEFAULT_APP_SETTINGS,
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

export function loadActiveUser(): UserAccount | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.USER);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as UserAccount;
    const predefined = PREDEFINED_USERS.find((u) => u.id === parsed.id);
    if (predefined) {
      const { passwordDemo: _ignored, ...freshAccount } = predefined;
      return freshAccount;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function saveActiveUser(user: UserAccount | null): void {
  try {
    if (!user) {
      localStorage.removeItem(STORAGE_KEYS.USER);
    } else {
      localStorage.setItem(STORAGE_KEYS.USER, JSON.stringify(user));
    }
  } catch {
    // Abaikan error localStorage
  }
}

export function getStorageStatusInfo(settings: AppSettings): StorageStatusInfo {
  const hasEndpoint = Boolean(settings.remoteEndpointUrl.trim());
  if (settings.storageMode === 'apps_script' && hasEndpoint) {
    return {
      isPermanentCloud: true,
      mode: 'apps_script',
      label: 'Terhubung ke Google Spreadsheet / Apps Script',
      detail: `Endpoint aktif: ${settings.remoteEndpointUrl}. Sinkronisasi data dilakukan ke spreadsheet instansi.`,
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
    label: 'Penyimpanan Sementara Browser (LocalStorage)',
    detail:
      'Data saat ini disimpan secara lokal di peramban Anda dan belum tersinkronisasi ke Google Spreadsheet atau server basis data permanen.',
  };
}

export async function syncSnapshotToRemote(
  snapshot: BudgetSnapshot,
  settings: AppSettings,
): Promise<{ ok: boolean; message: string }> {
  const url = settings.remoteEndpointUrl.trim();
  if (!url) {
    return {
      ok: false,
      message: 'URL endpoint Google Apps Script / REST API belum dikonfigurasi pada menu Pengaturan.',
    };
  }

  try {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    if (settings.remoteApiToken.trim()) {
      headers['Authorization'] = `Bearer ${settings.remoteApiToken.trim()}`;
    }

    const res = await fetch(url, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        action: 'save_snapshot',
        snapshot,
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
      message: 'Snapshot berhasil dikirim ke endpoint remote.',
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

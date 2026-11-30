import type {
  AppSettings,
  BudgetSnapshot,
  StorageStatusInfo,
} from '../types/budget';
import { syncSnapshotRemoteApi } from './apiClient';

export function getStorageStatusInfo(settings: AppSettings): StorageStatusInfo {
  const hasEndpoint = Boolean(settings.remoteEndpointUrl.trim());
  if (settings.storageMode === 'apps_script' && hasEndpoint) {
    return {
      isPermanentCloud: true,
      mode: 'apps_script',
      label: 'Terhubung ke Google Spreadsheet / Apps Script',
      detail: `Endpoint aktif: ${settings.remoteEndpointUrl}. Sinkronisasi melalui server terproteksi.`,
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
    isPermanentCloud: true,
    mode: 'browser_local',
    label: 'Basis Data Internal Server SIPANGGAR (Terproteksi)',
    detail:
      'Data anggaran disimpan di server terautentikasi dengan backup berkala otomatis dan jejak audit aktivitas.',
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
      message:
        'URL endpoint Google Apps Script / REST API belum dikonfigurasi pada menu Pengaturan.',
    };
  }

  try {
    const res = await syncSnapshotRemoteApi(
      snapshot.id,
      url,
      settings.remoteApiToken,
    );
    return {
      ok: res.ok,
      message: res.message,
    };
  } catch (err) {
    return {
      ok: false,
      message:
        err instanceof Error
          ? err.message
          : 'Gagal menghubungi endpoint remote melalui server.',
    };
  }
}

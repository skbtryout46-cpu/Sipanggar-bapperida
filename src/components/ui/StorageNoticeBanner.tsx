import { Database, HardDrive, RefreshCw, Settings2 } from 'lucide-react';
import { AppSettings, NavPageId } from '../../types/budget';
import { getStorageStatusInfo } from '../../services/storageService';
import { formatTanggalWaktu } from '../../utils/formatters';

interface StorageNoticeBannerProps {
  settings: AppSettings;
  isSyncing?: boolean;
  onSyncNow?: () => void;
  onNavigate?: (page: NavPageId) => void;
}

export function StorageNoticeBanner({
  settings,
  isSyncing = false,
  onSyncNow,
  onNavigate,
}: StorageNoticeBannerProps) {
  const info = getStorageStatusInfo(settings);

  return (
    <div
      className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3 rounded-lg border text-xs ${
        info.isPermanentCloud
          ? 'bg-emerald-50/70 border-emerald-200 text-emerald-900'
          : 'bg-amber-50/70 border-amber-200 text-amber-900'
      }`}
    >
      <div className="flex items-start sm:items-center gap-2.5 min-w-0">
        {info.isPermanentCloud ? (
          <Database className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5 sm:mt-0" />
        ) : (
          <HardDrive className="w-4 h-4 text-amber-700 shrink-0 mt-0.5 sm:mt-0" />
        )}
        <div className="min-w-0">
          <span className="font-semibold">{info.label}</span>
          <span className="mx-1.5 text-slate-400" aria-hidden="true">·</span>
          <span className="text-slate-700">{info.detail}</span>
          {info.isPermanentCloud && settings.lastSyncedAt && (
            <span className="ml-1.5 text-[11px] font-medium text-emerald-800">
              (Sinkron terakhir: {formatTanggalWaktu(settings.lastSyncedAt)})
            </span>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 shrink-0 self-start sm:self-auto">
        {info.isPermanentCloud && onSyncNow && (
          <button
            type="button"
            disabled={isSyncing}
            onClick={onSyncNow}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md font-semibold bg-emerald-700 text-white hover:bg-emerald-800 disabled:opacity-60 transition-colors whitespace-nowrap"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
            <span>{isSyncing ? 'Menyinkronkan...' : 'Sinkronkan Data'}</span>
          </button>
        )}

        {onNavigate && (
          <button
            type="button"
            onClick={() => onNavigate('pengaturan')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md font-semibold bg-white border border-slate-200 text-slate-800 hover:bg-slate-50 transition-colors whitespace-nowrap"
          >
            <Settings2 className="w-3.5 h-3.5" />
            <span>Atur Sinkronisasi</span>
          </button>
        )}
      </div>
    </div>
  );
}

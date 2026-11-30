import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  RefreshCw,
  TrendingUp,
  UserCheck,
} from 'lucide-react';
import {
  BudgetPhase,
  BudgetSnapshot,
  NavPageId,
  UserAccount,
} from '../../types/budget';
import { INSTITUTION_INFO, SIDEBAR_NAV_ITEMS } from '../../config/appConfig';

interface HeaderProps {
  activePage: NavPageId;
  snapshots: BudgetSnapshot[];
  selectedYear: number;
  onSelectYear: (year: number) => void;
  phase: BudgetPhase;
  onChangePhase: (phase: BudgetPhase) => void;
  user: UserAccount;
  onLogout: () => void;
  onOpenMobileMenu: () => void;
  sidebarCollapsed?: boolean;
  onToggleSidebar?: () => void;
  kegiatanWarningCount: number;
  targetPersen: number;
  onOpenWarnings: () => void;
  syncEnabled?: boolean;
  isSyncing?: boolean;
  lastSyncedAt?: string | null;
  onSyncNow?: () => void;
}

export function Header({
  activePage,
  snapshots,
  selectedYear,
  onSelectYear,
  phase,
  onChangePhase,
  user,
  onLogout,
  onOpenMobileMenu,
  sidebarCollapsed = false,
  onToggleSidebar,
  kegiatanWarningCount,
  targetPersen,
  onOpenWarnings,
  syncEnabled = false,
  isSyncing = false,
  lastSyncedAt,
  onSyncNow,
}: HeaderProps) {
  const currentNav = SIDEBAR_NAV_ITEMS.find((n) => n.id === activePage);
  const availableYears = Array.from(
    new Set(snapshots.map((s) => s.tahunAnggaran)),
  ).sort((a, b) => b - a);

  const isDashboard = activePage === 'dashboard';

  return (
    <header className="sticky top-0 z-30 bg-[#f4f7fb]/95 backdrop-blur border-b border-slate-200/90 no-print">
      <div className="flex flex-wrap items-center justify-between gap-2.5 sm:gap-3 px-3 sm:px-5 2xl:px-6 py-2.5 2xl:py-3 max-w-[1600px] mx-auto">
        {/* Left: Welcome / Page Heading */}
        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 flex-1">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            className="lg:hidden p-2 rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 shrink-0"
            aria-label="Buka menu navigasi"
          >
            <Menu className="w-5 h-5" />
          </button>

          {onToggleSidebar && (
            <button
              type="button"
              onClick={onToggleSidebar}
              className="hidden lg:inline-flex p-2 rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 transition-colors shrink-0"
              title={sidebarCollapsed ? 'Tampilkan sidebar penuh' : 'Ciutkan sidebar'}
              aria-label={sidebarCollapsed ? 'Tampilkan sidebar penuh' : 'Ciutkan sidebar'}
            >
              {sidebarCollapsed ? (
                <PanelLeftOpen className="w-4 h-4" />
              ) : (
                <PanelLeftClose className="w-4 h-4" />
              )}
            </button>
          )}

          <div className="hidden sm:flex w-9 h-9 2xl:w-10 2xl:h-10 rounded-xl bg-blue-50 border border-blue-100 text-[#1971f5] items-center justify-center shrink-0">
            <TrendingUp className="w-4 h-4 2xl:w-5 2xl:h-5" />
          </div>

          <div className="min-w-0">
            <h1 className="text-sm sm:text-base xl:text-lg 2xl:text-xl font-extrabold text-slate-900 tracking-tight truncate">
              {isDashboard
                ? 'Selamat Datang di SIPANGGAR'
                : currentNav?.label || 'SIPANGGAR'}
            </h1>
            <p className="text-[11px] 2xl:text-xs text-slate-600 truncate">
              {isDashboard
                ? 'Dashboard Pemantauan Anggaran dan Realisasi Keuangan'
                : currentNav?.description}
            </p>
            <p className="text-[11px] font-medium text-slate-500 truncate hidden xl:block">
              {INSTITUTION_INFO.agencyFullName}
            </p>
          </div>
        </div>

        {/* Right: Elevated Selector Cards & User Access */}
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 shrink-0 max-w-full">
          {/* Tahun Anggaran Card */}
          <div className="flex items-center gap-1.5 sm:gap-2 px-2.5 py-1 2xl:px-3 2xl:py-1.5 rounded-xl bg-white border border-slate-200 shadow-xs">
            <Calendar className="w-3.5 h-3.5 2xl:w-4 2xl:h-4 text-[#1971f5] shrink-0" />
            <div className="leading-tight">
              <label
                htmlFor="header-tahun-select"
                className="block text-[9.5px] 2xl:text-[10px] font-medium text-slate-400"
              >
                Tahun Anggaran
              </label>
              <select
                id="header-tahun-select"
                value={selectedYear}
                onChange={(e) => onSelectYear(Number(e.target.value))}
                className="text-xs font-bold text-slate-900 bg-transparent focus:outline-none cursor-pointer pr-1"
              >
                {availableYears.map((yr) => (
                  <option key={yr} value={yr}>
                    {yr}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Fase Anggaran Card */}
          <div className="flex items-center px-2.5 py-1 2xl:px-3 2xl:py-1.5 rounded-xl bg-white border border-blue-200 shadow-xs">
            <div className="leading-tight">
              <label
                htmlFor="header-phase-select"
                className="block text-[9.5px] 2xl:text-[10px] font-medium text-blue-600"
              >
                Fase Pagu
              </label>
              <select
                id="header-phase-select"
                value={phase}
                onChange={(e) => onChangePhase(e.target.value as BudgetPhase)}
                className="text-xs font-bold text-blue-900 bg-transparent focus:outline-none cursor-pointer"
              >
                <option value="perubahan">Perubahan</option>
                <option value="pergeseran2">Pergeseran II</option>
                <option value="induk">Induk</option>
              </select>
            </div>
          </div>

          {/* Peringatan Serapan Kegiatan */}
          <button
            type="button"
            onClick={onOpenWarnings}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 2xl:px-3 2xl:py-2 rounded-xl border text-xs font-bold transition-colors whitespace-nowrap shrink-0 shadow-xs ${
              kegiatanWarningCount > 0
                ? 'bg-amber-50 border-amber-300 text-amber-900 hover:bg-amber-100'
                : 'bg-emerald-50 border-emerald-200 text-emerald-800 hover:bg-emerald-100'
            }`}
            title={
              kegiatanWarningCount > 0
                ? `${kegiatanWarningCount} kegiatan belum terserap sesuai target ${targetPersen}%`
                : `Semua kegiatan memenuhi target ${targetPersen}%`
            }
          >
            {kegiatanWarningCount > 0 ? (
              <>
                <AlertTriangle className="w-3.5 h-3.5 2xl:w-4 2xl:h-4 text-amber-700 shrink-0" />
                <span>{kegiatanWarningCount} Peringatan</span>
              </>
            ) : (
              <>
                <CheckCircle2 className="w-3.5 h-3.5 2xl:w-4 2xl:h-4 text-emerald-700 shrink-0" />
                <span>Target Terpenuhi</span>
              </>
            )}
          </button>

          {syncEnabled && onSyncNow && (
            <button
              type="button"
              disabled={isSyncing}
              onClick={onSyncNow}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 2xl:px-3 2xl:py-2 rounded-xl border border-blue-200 bg-blue-50 text-blue-900 hover:bg-blue-100 disabled:opacity-60 text-xs font-bold transition-colors whitespace-nowrap shrink-0 shadow-xs"
              title={
                lastSyncedAt
                  ? `Tarik data terbaru dari Google Spreadsheet (Terakhir: ${new Date(lastSyncedAt).toLocaleString('id-ID')})`
                  : 'Tarik data terbaru dari Google Spreadsheet'
              }
            >
              <RefreshCw
                className={`w-3.5 h-3.5 2xl:w-4 2xl:h-4 text-blue-700 shrink-0 ${
                  isSyncing ? 'animate-spin' : ''
                }`}
              />
              <span className="hidden sm:inline">
                {isSyncing ? 'Sinkron...' : 'Sinkronkan'}
              </span>
            </button>
          )}

          {/* User Profile & Logout */}
          <div className="flex items-center gap-2 pl-2 pr-1 py-1 2xl:pl-2.5 2xl:pr-1.5 2xl:py-1.5 rounded-xl bg-white border border-slate-200 shadow-xs">
            <div className="w-7 h-7 rounded-full bg-blue-100 text-blue-800 flex items-center justify-center shrink-0">
              <UserCheck className="w-3.5 h-3.5 2xl:w-4 2xl:h-4" />
            </div>
            <div className="hidden md:block leading-tight pr-0.5">
              <div className="text-xs font-bold text-slate-900 truncate max-w-[120px] 2xl:max-w-[140px]">
                {user.role === 'admin' ? 'Admin Keuangan' : 'Pimpinan'}
              </div>
              <div className="text-[10px] text-slate-500 truncate max-w-[120px] 2xl:max-w-[140px]">
                {user.namaLengkap}
              </div>
            </div>
            <button
              type="button"
              onClick={onLogout}
              className="inline-flex items-center gap-1 px-2 py-1 2xl:px-2.5 2xl:py-1.5 rounded-lg text-xs font-semibold text-slate-600 hover:text-red-700 hover:bg-red-50 transition-colors whitespace-nowrap"
              title="Keluar atau ganti pengguna"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden 2xl:inline">Keluar</span>
            </button>
          </div>
        </div>
      </div>
    </header>
  );
}

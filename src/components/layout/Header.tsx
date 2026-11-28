import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  LogOut,
  Menu,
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
  kegiatanWarningCount: number;
  targetPersen: number;
  onOpenWarnings: () => void;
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
  kegiatanWarningCount,
  targetPersen,
  onOpenWarnings,
}: HeaderProps) {
  const currentNav = SIDEBAR_NAV_ITEMS.find((n) => n.id === activePage);
  const availableYears = Array.from(
    new Set(snapshots.map((s) => s.tahunAnggaran)),
  ).sort((a, b) => b - a);

  const isDashboard = activePage === 'dashboard';

  return (
    <header className="sticky top-0 z-30 bg-[#f4f7fb]/95 backdrop-blur border-b border-slate-200/90 no-print">
      <div className="flex flex-wrap items-center justify-between gap-4 px-4 sm:px-6 py-3.5 max-w-[1440px] mx-auto">
        {/* Left: Welcome / Page Heading */}
        <div className="flex items-center gap-3.5 min-w-0">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            className="lg:hidden p-2 rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
            aria-label="Buka menu navigasi"
          >
            <Menu className="w-5 h-5" />
          </button>

          <div className="hidden sm:flex w-10 h-10 rounded-xl bg-blue-50 border border-blue-100 text-[#1971f5] items-center justify-center shrink-0">
            <TrendingUp className="w-5 h-5" />
          </div>

          <div className="min-w-0">
            <h1 className="text-base sm:text-xl font-extrabold text-slate-900 tracking-tight truncate">
              {isDashboard
                ? 'Selamat Datang di SIPANGGAR'
                : currentNav?.label || 'SIPANGGAR'}
            </h1>
            <p className="text-xs text-slate-600 truncate">
              {isDashboard
                ? 'Dashboard Pemantauan Anggaran dan Realisasi Keuangan'
                : currentNav?.description}
            </p>
            <p className="text-[11px] font-medium text-slate-500 truncate hidden md:block">
              {INSTITUTION_INFO.agencyFullName}
            </p>
          </div>
        </div>

        {/* Right: Elevated Selector Cards & User Access */}
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {/* Tahun Anggaran Card */}
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white border border-slate-200 shadow-xs">
            <Calendar className="w-4 h-4 text-[#1971f5] shrink-0" />
            <div className="leading-tight">
              <label
                htmlFor="header-tahun-select"
                className="block text-[10px] font-medium text-slate-400"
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
          <div className="flex items-center px-3 py-1.5 rounded-xl bg-white border border-blue-200 shadow-xs">
            <div className="leading-tight">
              <label
                htmlFor="header-phase-select"
                className="block text-[10px] font-medium text-blue-600"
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
            className={`inline-flex items-center gap-2 px-3 py-2 rounded-xl border text-xs font-bold transition-colors whitespace-nowrap shrink-0 shadow-xs ${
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
                <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" />
                <span>{kegiatanWarningCount} Peringatan</span>
              </>
            ) : (
              <>
                <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                <span>Target Terpenuhi</span>
              </>
            )}
          </button>

          {/* User Profile & Logout */}
          <div className="flex items-center gap-2.5 pl-2.5 pr-1.5 py-1.5 rounded-xl bg-white border border-slate-200 shadow-xs">
            <div className="w-7 h-7 rounded-full bg-blue-100 text-blue-800 flex items-center justify-center shrink-0">
              <UserCheck className="w-4 h-4" />
            </div>
            <div className="hidden sm:block leading-tight pr-1">
              <div className="text-xs font-bold text-slate-900 truncate max-w-[140px]">
                {user.role === 'admin' ? 'Admin Keuangan' : 'Pimpinan'}
              </div>
              <div className="text-[10px] text-slate-500 truncate max-w-[140px]">
                {user.namaLengkap}
              </div>
            </div>
            <button
              type="button"
              onClick={onLogout}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-slate-600 hover:text-red-700 hover:bg-red-50 transition-colors whitespace-nowrap"
              title="Keluar atau ganti pengguna"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden xl:inline">Keluar</span>
            </button>
          </div>
        </div>
      </div>
    </header>
  );
}

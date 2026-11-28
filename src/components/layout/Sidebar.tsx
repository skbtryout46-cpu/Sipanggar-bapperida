import {
  BarChart3,
  CalendarRange,
  Database,
  FileSpreadsheet,
  FileText,
  History,
  LayoutDashboard,
  ListChecks,
  Settings,
  Wallet,
  X,
} from 'lucide-react';
import { INSTITUTION_INFO, SIDEBAR_NAV_ITEMS } from '../../config/appConfig';
import { NavPageId, UserAccount } from '../../types/budget';
import { LogoNagekeo } from '../ui/LogoNagekeo';
import { NagekeoSidebarArt } from '../ui/NagekeoSidebarArt';

interface SidebarProps {
  activePage: NavPageId;
  onSelectPage: (page: NavPageId) => void;
  user: UserAccount;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const NAV_ICONS: Record<NavPageId, React.ComponentType<{ className?: string }>> = {
  dashboard: LayoutDashboard,
  'data-anggaran': Wallet,
  'realisasi-keuangan': BarChart3,
  'monitoring-triwulan': CalendarRange,
  'monitoring-subkegiatan': ListChecks,
  'master-data': Database,
  'import-excel': FileSpreadsheet,
  laporan: FileText,
  'riwayat-pembaruan': History,
  pengaturan: Settings,
};

export function Sidebar({
  activePage,
  onSelectPage,
  user,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const navContent = (
    <div className="flex flex-col h-full bg-gradient-to-b from-[#0b2349] via-[#0e2a58] to-[#0d254c] text-slate-100 select-none">
      {/* Top Institutional Crest & Identity */}
      <div className="relative px-5 pt-5 pb-4 text-center border-b border-white/10">
        <button
          type="button"
          onClick={onCloseMobile}
          className="lg:hidden absolute right-3 top-3 p-1.5 rounded-lg text-blue-200 hover:text-white hover:bg-white/10"
          aria-label="Tutup menu navigasi"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex justify-center mb-2.5">
          <LogoNagekeo className="w-14 h-14 drop-shadow-md" />
        </div>

        <div className="text-lg font-extrabold tracking-wide text-white">
          {INSTITUTION_INFO.appName}
        </div>
        <p className="mt-1 text-[11px] leading-snug text-blue-100/85">
          {INSTITUTION_INFO.appFullName}
        </p>

        <div className="mt-3 pt-3 border-t border-white/15">
          <div className="text-xs font-bold text-white tracking-wide">
            BAPPERIDA
          </div>
          <div className="text-[11px] text-blue-200/90">
            Kabupaten Nagekeo
          </div>
        </div>
      </div>

      {/* Navigation Links */}
      <nav
        className="flex-1 overflow-y-auto px-3 py-3.5 space-y-1"
        aria-label="Menu Utama SIPANGGAR"
      >
        {SIDEBAR_NAV_ITEMS.filter((item) => !item.hidden).map((item) => {
          const Icon = NAV_ICONS[item.id];
          const isActive = activePage === item.id;
          const isImportRestricted = item.id === 'import-excel' && user.role !== 'admin';

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                onSelectPage(item.id);
                onCloseMobile();
              }}
              className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-left text-[13px] font-medium transition-all ${
                isActive
                  ? 'bg-[#1971f5] text-white shadow-md shadow-blue-950/40 font-semibold'
                  : 'text-blue-100/85 hover:bg-white/10 hover:text-white'
              }`}
            >
              <Icon
                className={`w-4 h-4 shrink-0 ${
                  isActive ? 'text-white' : 'text-blue-300/85'
                }`}
              />
              <span className="truncate flex-1">{item.label}</span>
              {isImportRestricted && (
                <span className="text-[10px] font-medium text-blue-300/80 shrink-0">
                  Admin
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Scenic Nagekeo Footer */}
      <div className="shrink-0">
        <NagekeoSidebarArt />
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-[256px] shrink-0 bg-[#0b2349]">
        <div className="sticky top-0 h-screen">{navContent}</div>
      </aside>

      {/* Mobile & Tablet Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/60"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative w-[264px] max-w-[85vw] h-full shadow-2xl z-10">
            {navContent}
          </div>
        </div>
      )}
    </>
  );
}

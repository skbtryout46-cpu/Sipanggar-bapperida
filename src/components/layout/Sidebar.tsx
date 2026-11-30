import {
  BarChart3,
  CalendarRange,
  Database,
  FileSpreadsheet,
  FileText,
  History,
  LayoutDashboard,
  ListChecks,
  PanelLeftClose,
  PanelLeftOpen,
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
  collapsed?: boolean;
  onToggleCollapse?: () => void;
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
  collapsed = false,
  onToggleCollapse,
}: SidebarProps) {
  const renderNavContent = (isCollapsed: boolean) => (
    <div className="flex flex-col h-full bg-gradient-to-b from-[#0b2349] via-[#0e2a58] to-[#0d254c] text-slate-100 select-none">
      {/* Top Institutional Crest & Identity */}
      <div
        className={`relative border-b border-white/10 transition-all ${
          isCollapsed
            ? 'px-2 pt-3 pb-3 text-center'
            : 'px-4 pt-3.5 pb-3 2xl:px-5 2xl:pt-5 2xl:pb-4 text-center'
        }`}
      >
        <button
          type="button"
          onClick={onCloseMobile}
          className="lg:hidden absolute right-3 top-3 p-1.5 rounded-lg text-blue-200 hover:text-white hover:bg-white/10"
          aria-label="Tutup menu navigasi"
        >
          <X className="w-5 h-5" />
        </button>

        {onToggleCollapse && (
          <button
            type="button"
            onClick={onToggleCollapse}
            className="hidden lg:inline-flex items-center justify-center absolute right-2 top-2 p-1.5 rounded-lg text-blue-200/80 hover:text-white hover:bg-white/10 transition-colors"
            title={isCollapsed ? 'Perluas sidebar' : 'Ciutkan sidebar'}
            aria-label={isCollapsed ? 'Perluas sidebar' : 'Ciutkan sidebar'}
          >
            {isCollapsed ? (
              <PanelLeftOpen className="w-4 h-4" />
            ) : (
              <PanelLeftClose className="w-4 h-4" />
            )}
          </button>
        )}

        <div className={`flex justify-center ${isCollapsed ? 'mt-6 mb-1' : 'mb-2'}`}>
          <LogoNagekeo
            className={`drop-shadow-md transition-all ${
              isCollapsed ? 'w-9 h-9' : 'w-11 h-11 2xl:w-14 2xl:h-14'
            }`}
          />
        </div>

        {!isCollapsed ? (
          <>
            <div className="text-base 2xl:text-lg font-extrabold tracking-wide text-white leading-tight">
              {INSTITUTION_INFO.appName}
            </div>
            <p className="mt-0.5 text-[10.5px] 2xl:text-[11px] leading-snug text-blue-100/85">
              {INSTITUTION_INFO.appFullName}
            </p>

            <div className="mt-2 pt-2 2xl:mt-3 2xl:pt-3 border-t border-white/15">
              <div className="text-[11px] 2xl:text-xs font-bold text-white tracking-wide">
                BAPPERIDA
              </div>
              <div className="text-[10.5px] 2xl:text-[11px] text-blue-200/90">
                Kabupaten Nagekeo
              </div>
            </div>
          </>
        ) : (
          <div className="text-[10px] font-extrabold tracking-wider text-blue-100 mt-1">
            BAPPERIDA
          </div>
        )}
      </div>

      {/* Navigation Links */}
      <nav
        className={`flex-1 overflow-y-auto laptop-compact-nav space-y-0.5 2xl:space-y-1 ${
          isCollapsed ? 'px-2 py-3' : 'px-2.5 py-2.5 2xl:px-3 2xl:py-3.5'
        }`}
        aria-label="Menu Utama SIPANGGAR"
      >
        {SIDEBAR_NAV_ITEMS.filter(
          (item) => !item.hidden && (!item.adminOnly || user.role === 'admin'),
        ).map((item) => {
          const Icon = NAV_ICONS[item.id];
          const isActive = activePage === item.id;
          const isImportRestricted = item.id === 'import-excel' && user.role !== 'admin';

          return (
            <button
              key={item.id}
              type="button"
              title={isCollapsed ? item.label : undefined}
              onClick={() => {
                onSelectPage(item.id);
                onCloseMobile();
              }}
              className={`w-full flex items-center rounded-lg text-left text-[12.5px] 2xl:text-[13px] font-medium transition-all ${
                isCollapsed ? 'justify-center px-2 py-2.5' : 'gap-2.5 2xl:gap-3 px-3 py-2 2xl:py-2.5'
              } ${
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
              {!isCollapsed && (
                <>
                  <span className="truncate flex-1">{item.label}</span>
                  {isImportRestricted && (
                    <span className="text-[10px] font-medium text-blue-300/80 shrink-0">
                      Admin
                    </span>
                  )}
                </>
              )}
            </button>
          );
        })}
      </nav>

      {/* Scenic Nagekeo Footer */}
      {!isCollapsed && (
        <div className="shrink-0">
          <NagekeoSidebarArt />
        </div>
      )}
    </div>
  );

  return (
    <>
      {/* Desktop Sidebar (Collapsible & Proportional for 13" Laptop) */}
      <aside
        className={`hidden lg:block shrink-0 bg-[#0b2349] transition-[width] duration-200 ease-out no-print ${
          collapsed ? 'w-[72px]' : 'w-[224px] xl:w-[236px] 2xl:w-[256px]'
        }`}
      >
        <div className="sticky top-0 h-screen">{renderNavContent(collapsed)}</div>
      </aside>

      {/* Mobile & Tablet Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex no-print">
          <div
            className="fixed inset-0 bg-slate-950/60"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative w-[264px] max-w-[85vw] h-full shadow-2xl z-10">
            {renderNavContent(false)}
          </div>
        </div>
      )}
    </>
  );
}

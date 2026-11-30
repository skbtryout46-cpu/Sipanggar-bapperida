/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type {
  AppSettings,
  BudgetPhase,
  BudgetSnapshot,
  ImportHistoryEntry,
  NavPageId,
  QuarterlySnapshotEntry,
  UserAccount,
} from './types/budget';
import {
  commitSnapshotImportApi,
  deleteSnapshotApi,
  fetchWorkspaceState,
  logoutFromServer,
  pingServerSession,
  purgeLegacySensitiveBrowserStorage,
  registerUnauthorizedHandler,
  resetWorkspaceBaselineApi,
  saveSettingsApi,
  selectActiveSnapshotApi,
  setInMemoryAuthToken,
  updateQuarterlyApi,
  type WorkspacePayload,
} from './services/apiClient';
import { Sidebar } from './components/layout/Sidebar';
import { Header } from './components/layout/Header';
import { KegiatanWarningModal } from './components/modals/KegiatanWarningModal';
import { evaluateKegiatanWarnings, summarizePrograms } from './utils/budgetAnalytics';
import { LoginPage } from './pages/LoginPage';
import { DashboardPage } from './pages/DashboardPage';
import { DataAnggaranPage } from './pages/DataAnggaranPage';
import { RealisasiKeuanganPage } from './pages/RealisasiKeuanganPage';
import { MonitoringTriwulanPage } from './pages/MonitoringTriwulanPage';
import { MonitoringSubkegiatanPage } from './pages/MonitoringSubkegiatanPage';
import { MasterDataPage } from './pages/MasterDataPage';
import { ImportExcelPage } from './pages/ImportExcelPage';
import { LaporanPage } from './pages/LaporanPage';
import { RiwayatPembaruanPage } from './pages/RiwayatPembaruanPage';
import { PengaturanPage } from './pages/PengaturanPage';

const ADMIN_ONLY_PAGES: Set<NavPageId> = new Set([
  'import-excel',
  'riwayat-pembaruan',
]);

export default function App() {
  const [user, setUser] = useState<UserAccount | null>(null);
  const [workspace, setWorkspace] = useState<WorkspacePayload | null>(null);
  const [loadingWorkspace, setLoadingWorkspace] = useState(false);
  const [authNotice, setAuthNotice] = useState<string>('');
  const [idleTimeoutMs, setIdleTimeoutMs] = useState<number>(15 * 60 * 1000);

  const [activePage, setActivePage] = useState<NavPageId>('dashboard');
  const [viewSnapshotId, setViewSnapshotId] = useState<string | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() => {
    try {
      return localStorage.getItem('sipanggar_sidebar_collapsed_v1') === '1';
    } catch {
      return false;
    }
  });
  const [warningModalOpen, setWarningModalOpen] = useState(false);
  const [monitoringKegiatanFilter, setMonitoringKegiatanFilter] = useState<
    string | null
  >(null);
  const [phaseOverride, setPhaseOverride] = useState<BudgetPhase | null>(null);

  const lastActivityRef = useRef<number>(Date.now());

  const clearClientSessionState = useCallback((notice = '') => {
    setInMemoryAuthToken(null);
    setUser(null);
    setWorkspace(null);
    setViewSnapshotId(null);
    setPhaseOverride(null);
    setWarningModalOpen(false);
    setMobileMenuOpen(false);
    setActivePage('dashboard');
    setAuthNotice(notice);
  }, []);

  useEffect(() => {
    purgeLegacySensitiveBrowserStorage();
    registerUnauthorizedHandler((reason, message) => {
      const msg =
        reason === 'idle_timeout'
          ? 'Sesi Anda diakhiri otomatis karena tidak ada aktivitas selama 15 menit.'
          : message || 'Sesi Anda telah berakhir. Silakan login kembali.';
      clearClientSessionState(msg);
    });
  }, [clearClientSessionState]);

  const applyWorkspacePayload = useCallback((data: WorkspacePayload) => {
    setWorkspace(data);
    setViewSnapshotId(data.activeSnapshotId);
    setPhaseOverride(data.settings.faseAnggaranAktif);
  }, []);

  const handleAuthenticated = useCallback(
    async (payload: { user: UserAccount; idleTimeoutMs: number }) => {
      setAuthNotice('');
      setUser(payload.user);
      setIdleTimeoutMs(payload.idleTimeoutMs || 15 * 60 * 1000);
      lastActivityRef.current = Date.now();
      setActivePage('dashboard');
      setLoadingWorkspace(true);
      try {
        const ws = await fetchWorkspaceState();
        applyWorkspacePayload(ws);
      } catch (err) {
        clearClientSessionState(
          err instanceof Error
            ? err.message
            : 'Gagal memuat data anggaran setelah login.',
        );
      } finally {
        setLoadingWorkspace(false);
      }
    },
    [applyWorkspacePayload, clearClientSessionState],
  );

  const handleLogout = useCallback(async () => {
    await logoutFromServer('manual');
    clearClientSessionState('Anda telah keluar dari sistem SIPANGGAR dengan aman.');
  }, [clearClientSessionState]);

  // Pemantau Idle Session Timeout & validasi sesi periodik
  useEffect(() => {
    if (!user) return;
    lastActivityRef.current = Date.now();

    const bumpActivity = () => {
      lastActivityRef.current = Date.now();
    };

    const events = [
      'mousemove',
      'mousedown',
      'keydown',
      'touchstart',
      'scroll',
    ] as const;
    for (const ev of events) {
      window.addEventListener(ev, bumpActivity, { passive: true });
    }

    const idleCheckTimer = window.setInterval(() => {
      if (Date.now() - lastActivityRef.current >= idleTimeoutMs) {
        logoutFromServer('idle_timeout').finally(() => {
          clearClientSessionState(
            'Sesi Anda diakhiri otomatis karena tidak ada aktivitas selama 15 menit.',
          );
        });
      }
    }, 10_000);

    const passivePingTimer = window.setInterval(() => {
      pingServerSession(true);
    }, 60_000);

    return () => {
      for (const ev of events) {
        window.removeEventListener(ev, bumpActivity);
      }
      window.clearInterval(idleCheckTimer);
      window.clearInterval(passivePingTimer);
    };
  }, [user, idleTimeoutMs, clearClientSessionState]);

  const handleToggleSidebar = () => {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('sipanggar_sidebar_collapsed_v1', next ? '1' : '0');
      } catch {
        // Abaikan error penyimpanan preferensi tata letak
      }
      return next;
    });
  };

  const handleSelectPage = useCallback(
    (page: NavPageId) => {
      if (user && user.role !== 'admin' && ADMIN_ONLY_PAGES.has(page)) {
        setActivePage('dashboard');
        return;
      }
      setActivePage(page);
    },
    [user],
  );

  const activeSnapshot = useMemo(() => {
    if (!workspace) return null;
    const targetId = viewSnapshotId || workspace.activeSnapshotId;
    return (
      workspace.snapshots.find((s) => s.id === targetId) ||
      workspace.snapshots.find((s) => s.id === workspace.activeSnapshotId) ||
      workspace.snapshots[0]
    );
  }, [workspace, viewSnapshotId]);

  const phase: BudgetPhase =
    phaseOverride || workspace?.settings.faseAnggaranAktif || 'perubahan';

  const programs = useMemo(
    () => (activeSnapshot ? summarizePrograms(activeSnapshot.items, phase) : []),
    [activeSnapshot, phase],
  );

  const warningSummary = useMemo(
    () =>
      activeSnapshot && workspace
        ? evaluateKegiatanWarnings(activeSnapshot.items, phase, workspace.settings)
        : null,
    [activeSnapshot, phase, workspace],
  );

  const handleSelectYear = (year: number) => {
    if (!workspace) return;
    const matching = workspace.snapshots.find((s) => s.tahunAnggaran === year);
    if (matching) {
      setViewSnapshotId(matching.id);
    }
  };

  const handleSelectSnapshot = async (snapshotId: string) => {
    const updated = await selectActiveSnapshotApi(snapshotId);
    applyWorkspacePayload(updated);
  };

  const handleCommitImport = async (
    newSnapshot: BudgetSnapshot,
    historyEntry: ImportHistoryEntry,
  ) => {
    const updated = await commitSnapshotImportApi(newSnapshot, historyEntry);
    applyWorkspacePayload(updated);
  };

  const handleDeleteSnapshot = async (snapshotId: string) => {
    const updated = await deleteSnapshotApi(snapshotId);
    applyWorkspacePayload(updated);
  };

  const handleUpdateQuarterlyData = async (
    quarterlyData: QuarterlySnapshotEntry[],
    historisLengkap: boolean,
  ) => {
    if (!activeSnapshot) return;
    const updated = await updateQuarterlyApi(
      activeSnapshot.id,
      quarterlyData,
      historisLengkap,
    );
    applyWorkspacePayload(updated);
  };

  const handleSaveSettings = async (
    updatedSettings: AppSettings,
    clearRemoteToken = false,
  ) => {
    const updated = await saveSettingsApi(updatedSettings, clearRemoteToken);
    applyWorkspacePayload(updated);
  };

  const handleResetBaseline = async () => {
    const updated = await resetWorkspaceBaselineApi();
    applyWorkspacePayload(updated);
  };

  const handleInspectKegiatan = (kegiatanKode: string) => {
    setMonitoringKegiatanFilter(kegiatanKode);
    handleSelectPage('monitoring-subkegiatan');
  };

  if (!user) {
    return (
      <LoginPage
        noticeMessage={authNotice}
        onAuthenticated={handleAuthenticated}
      />
    );
  }

  if (loadingWorkspace || !workspace || !activeSnapshot || !warningSummary) {
    return (
      <div className="min-h-screen bg-[#f4f7fb] flex items-center justify-center p-6">
        <div className="bg-white rounded-xl border border-slate-200 px-6 py-5 text-sm font-semibold text-slate-700 shadow-xs">
          Memuat data terautentikasi SIPANGGAR BAPPERIDA Kabupaten Nagekeo...
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen w-full max-w-full flex bg-[#f4f7fb] text-slate-900 overflow-x-clip">
      <Sidebar
        activePage={activePage}
        onSelectPage={handleSelectPage}
        user={user}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        collapsed={sidebarCollapsed}
        onToggleCollapse={handleToggleSidebar}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        <Header
          activePage={activePage}
          snapshots={workspace.snapshots}
          selectedYear={activeSnapshot.tahunAnggaran}
          onSelectYear={handleSelectYear}
          phase={phase}
          onChangePhase={setPhaseOverride}
          user={user}
          onLogout={handleLogout}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          sidebarCollapsed={sidebarCollapsed}
          onToggleSidebar={handleToggleSidebar}
          kegiatanWarningCount={warningSummary.totalPeringatan}
          targetPersen={warningSummary.targetPersen}
          onOpenWarnings={() => setWarningModalOpen(true)}
        />

        <main className="flex-1 p-3 sm:p-4 lg:p-5 2xl:p-6 max-w-[1600px] w-full mx-auto min-w-0">
          {activePage === 'dashboard' && (
            <DashboardPage
              snapshot={activeSnapshot}
              phase={phase}
              settings={workspace.settings}
              importHistory={workspace.importHistory}
              user={user}
              warningSummary={warningSummary}
              onOpenWarnings={() => setWarningModalOpen(true)}
              onInspectKegiatan={handleInspectKegiatan}
              onNavigate={handleSelectPage}
            />
          )}

          {activePage === 'data-anggaran' && (
            <DataAnggaranPage snapshot={activeSnapshot} phase={phase} />
          )}

          {activePage === 'realisasi-keuangan' && (
            <RealisasiKeuanganPage snapshot={activeSnapshot} phase={phase} />
          )}

          {activePage === 'monitoring-triwulan' && (
            <MonitoringTriwulanPage
              snapshot={activeSnapshot}
              phase={phase}
              user={user}
              onUpdateQuarterlyData={handleUpdateQuarterlyData}
            />
          )}

          {activePage === 'monitoring-subkegiatan' && (
            <MonitoringSubkegiatanPage
              snapshot={activeSnapshot}
              phase={phase}
              settings={workspace.settings}
              initialKegiatanFilter={monitoringKegiatanFilter}
              onClearKegiatanFilter={() => setMonitoringKegiatanFilter(null)}
            />
          )}

          {activePage === 'master-data' && (
            <MasterDataPage snapshot={activeSnapshot} phase={phase} />
          )}

          {activePage === 'import-excel' && user.role === 'admin' && (
            <ImportExcelPage
              currentSnapshot={activeSnapshot}
              phase={phase}
              settings={workspace.settings}
              user={user}
              canDeleteCurrentSnapshot={
                activeSnapshot.id !== workspace.baselineSnapshotId ||
                workspace.snapshots.length > 1
              }
              onCommitImport={handleCommitImport}
              onDeleteSnapshot={handleDeleteSnapshot}
            />
          )}

          {activePage === 'laporan' && (
            <LaporanPage
              snapshot={activeSnapshot}
              phase={phase}
              settings={workspace.settings}
            />
          )}

          {activePage === 'riwayat-pembaruan' && user.role === 'admin' && (
            <RiwayatPembaruanPage
              history={workspace.importHistory}
              snapshots={workspace.snapshots}
              activeSnapshotId={workspace.activeSnapshotId}
              baselineSnapshotId={workspace.baselineSnapshotId}
              user={user}
              onSelectSnapshot={handleSelectSnapshot}
              onDeleteSnapshot={handleDeleteSnapshot}
            />
          )}

          {activePage === 'pengaturan' && (
            <PengaturanPage
              settings={workspace.settings}
              snapshot={activeSnapshot}
              user={user}
              onSaveSettings={handleSaveSettings}
              onResetBaseline={handleResetBaseline}
              onWorkspaceReplaced={applyWorkspacePayload}
            />
          )}
        </main>
      </div>

      <KegiatanWarningModal
        open={warningModalOpen}
        onClose={() => setWarningModalOpen(false)}
        summary={warningSummary}
        programs={programs}
        phase={phase}
        tahunAnggaran={activeSnapshot.tahunAnggaran}
        onInspectKegiatan={handleInspectKegiatan}
        onNavigate={handleSelectPage}
      />
    </div>
  );
}

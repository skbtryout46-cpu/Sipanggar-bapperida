/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AppSettings,
  BudgetPhase,
  BudgetSnapshot,
  ImportHistoryEntry,
  NavPageId,
  QuarterlySnapshotEntry,
  UserAccount,
} from './types/budget';
import {
  loadWorkspaceState,
  pullLatestFromRemote,
  resetWorkspaceToBaseline,
  saveWorkspaceState,
  syncSnapshotToRemote,
} from './services/storageService';
import { INITIAL_IMPORT_HISTORY, INITIAL_SNAPSHOT } from './data/initialSnapshot';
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

export default function App() {
  const [user, setUser] = useState<UserAccount | null>(null);
  const [workspace, setWorkspace] = useState(() => loadWorkspaceState());
  const [activePage, setActivePage] = useState<NavPageId>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() => {
    try {
      return localStorage.getItem('sipanggar_sidebar_collapsed_v1') === '1';
    } catch {
      return false;
    }
  });
  const [warningModalOpen, setWarningModalOpen] = useState(false);
  const [monitoringKegiatanFilter, setMonitoringKegiatanFilter] = useState<string | null>(
    null,
  );
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncNotice, setSyncNotice] = useState<{ ok: boolean; text: string } | null>(
    null,
  );
  const initialSyncDoneRef = useRef(false);

  const handleToggleSidebar = () => {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('sipanggar_sidebar_collapsed_v1', next ? '1' : '0');
      } catch {
        // Abaikan error penyimpanan
      }
      return next;
    });
  };

  const activeSnapshot = useMemo(
    () =>
      workspace.snapshots.find((s) => s.id === workspace.activeSnapshotId) ||
      workspace.snapshots[0],
    [workspace.snapshots, workspace.activeSnapshotId],
  );

  const [selectedYear, setSelectedYear] = useState<number>(
    activeSnapshot.tahunAnggaran,
  );
  const [phase, setPhase] = useState<BudgetPhase>(
    workspace.settings.faseAnggaranAktif,
  );

  const programs = useMemo(
    () => summarizePrograms(activeSnapshot.items, phase),
    [activeSnapshot.items, phase],
  );

  const warningSummary = useMemo(
    () => evaluateKegiatanWarnings(activeSnapshot.items, phase, workspace.settings),
    [activeSnapshot.items, phase, workspace.settings],
  );

  const syncEnabled =
    workspace.settings.storageMode !== 'browser_local' &&
    Boolean(workspace.settings.remoteEndpointUrl.trim());

  useEffect(() => {
    saveWorkspaceState(workspace);
  }, [workspace]);

  const handlePullSync = useCallback(
    async (
      overrideSettings?: AppSettings,
      options?: { silent?: boolean },
    ): Promise<{ ok: boolean; message: string }> => {
      const effectiveSettings = overrideSettings || workspace.settings;
      if (
        effectiveSettings.storageMode === 'browser_local' ||
        !effectiveSettings.remoteEndpointUrl.trim()
      ) {
        return {
          ok: false,
          message: 'Sumber sinkronisasi lintas perangkat belum dikonfigurasi.',
        };
      }

      setIsSyncing(true);
      try {
        const res = await pullLatestFromRemote(
          effectiveSettings,
          activeSnapshot,
          phase,
          'Sinkronisasi Google Spreadsheet',
        );

        if (res.status === 'updated' && res.snapshot) {
          const syncedSnapshot = res.snapshot;
          setSelectedYear(syncedSnapshot.tahunAnggaran);
          setWorkspace((prev) => {
            const dedupedSnapshots = prev.snapshots.filter(
              (s) => s.id !== syncedSnapshot.id,
            );
            const nextHistory = res.importHistory
              ? res.importHistory
              : res.historyEntry
                ? [res.historyEntry, ...prev.importHistory]
                : prev.importHistory;

            return {
              ...prev,
              snapshots: [syncedSnapshot, ...dedupedSnapshots].slice(0, 12),
              activeSnapshotId: syncedSnapshot.id,
              importHistory: nextHistory.slice(0, 30),
              settings: {
                ...prev.settings,
                ...effectiveSettings,
                lastSyncedAt: res.syncedAt || new Date().toISOString(),
              },
            };
          });
          setSyncNotice({ ok: true, text: res.message });
          setTimeout(() => setSyncNotice(null), 5000);
          return { ok: true, message: res.message };
        }

        if (res.status === 'up_to_date') {
          setWorkspace((prev) => ({
            ...prev,
            settings: {
              ...prev.settings,
              ...effectiveSettings,
              lastSyncedAt: res.syncedAt || new Date().toISOString(),
            },
          }));
          if (!options?.silent) {
            setSyncNotice({ ok: true, text: res.message });
            setTimeout(() => setSyncNotice(null), 4000);
          }
          return { ok: true, message: res.message };
        }

        if (!options?.silent) {
          setSyncNotice({ ok: false, text: res.message });
          setTimeout(() => setSyncNotice(null), 6000);
        }
        return { ok: false, message: res.message };
      } finally {
        setIsSyncing(false);
      }
    },
    [workspace.settings, activeSnapshot, phase],
  );

  // Tarik pembaruan otomatis saat aplikasi pertama kali dibuka jika sinkronisasi aktif
  useEffect(() => {
    if (initialSyncDoneRef.current) return;
    if (syncEnabled) {
      initialSyncDoneRef.current = true;
      void handlePullSync(undefined, { silent: true });
    }
  }, [syncEnabled, handlePullSync]);

  const handleLogin = (loggedUser: UserAccount) => {
    setUser(loggedUser);
    setActivePage('dashboard');
    if (syncEnabled) {
      void handlePullSync(undefined, { silent: true });
    }
  };

  const handleLogout = () => {
    setUser(null);
  };

  const handleSelectYear = (year: number) => {
    setSelectedYear(year);
    const matching = workspace.snapshots.find((s) => s.tahunAnggaran === year);
    if (matching) {
      setWorkspace((prev) => ({ ...prev, activeSnapshotId: matching.id }));
    }
  };

  const handleSelectSnapshot = (snapshotId: string) => {
    const found = workspace.snapshots.find((s) => s.id === snapshotId);
    if (!found) return;
    setSelectedYear(found.tahunAnggaran);
    setWorkspace((prev) => ({ ...prev, activeSnapshotId: found.id }));
  };

  const handleCommitImport = async (
    newSnapshot: BudgetSnapshot,
    historyEntry: ImportHistoryEntry,
  ) => {
    const nextSnapshots = [newSnapshot, ...workspace.snapshots].slice(0, 12);
    const nextHistory = [historyEntry, ...workspace.importHistory].slice(0, 30);

    setSelectedYear(newSnapshot.tahunAnggaran);
    setWorkspace((prev) => ({
      ...prev,
      snapshots: nextSnapshots,
      activeSnapshotId: newSnapshot.id,
      importHistory: nextHistory,
    }));

    if (
      (workspace.settings.storageMode === 'apps_script' ||
        workspace.settings.storageMode === 'rest_api') &&
      workspace.settings.remoteEndpointUrl.trim()
    ) {
      const res = await syncSnapshotToRemote(
        newSnapshot,
        workspace.settings,
        nextHistory,
      );
      if (res.ok) {
        const nowIso = new Date().toISOString();
        setWorkspace((prev) => ({
          ...prev,
          settings: { ...prev.settings, lastSyncedAt: nowIso },
        }));
      }
    }
  };

  const handleDeleteSnapshot = (snapshotId: string) => {
    setWorkspace((prev) => {
      const remainingSnapshots = prev.snapshots.filter((s) => s.id !== snapshotId);
      const remainingHistory = prev.importHistory.filter(
        (h) => h.snapshotId !== snapshotId,
      );

      const safeSnapshots =
        remainingSnapshots.length > 0 ? remainingSnapshots : [INITIAL_SNAPSHOT];
      const safeHistory =
        remainingSnapshots.length > 0 ? remainingHistory : INITIAL_IMPORT_HISTORY;

      const nextActiveSnapshot =
        prev.activeSnapshotId === snapshotId
          ? safeSnapshots[0]
          : safeSnapshots.find((s) => s.id === prev.activeSnapshotId) || safeSnapshots[0];

      setSelectedYear(nextActiveSnapshot.tahunAnggaran);

      return {
        ...prev,
        snapshots: safeSnapshots,
        activeSnapshotId: nextActiveSnapshot.id,
        importHistory: safeHistory,
      };
    });
  };

  const handleUpdateQuarterlyData = (
    quarterlyData: QuarterlySnapshotEntry[],
    historisLengkap: boolean,
  ) => {
    const updatedSnapshot: BudgetSnapshot = {
      ...activeSnapshot,
      quarterlyData,
      quarterlyHistorisLengkap: historisLengkap,
    };

    setWorkspace((prev) => ({
      ...prev,
      snapshots: prev.snapshots.map((snap) =>
        snap.id === activeSnapshot.id ? updatedSnapshot : snap,
      ),
    }));

    if (
      (workspace.settings.storageMode === 'apps_script' ||
        workspace.settings.storageMode === 'rest_api') &&
      workspace.settings.remoteEndpointUrl.trim()
    ) {
      void syncSnapshotToRemote(
        updatedSnapshot,
        workspace.settings,
        workspace.importHistory,
      );
    }
  };

  const handleSaveSettings = (updated: AppSettings) => {
    setPhase(updated.faseAnggaranAktif);
    setWorkspace((prev) => ({
      ...prev,
      settings: updated,
    }));
  };

  const handleResetBaseline = () => {
    const baseline = resetWorkspaceToBaseline();
    setWorkspace(baseline);
    setSelectedYear(baseline.snapshots[0].tahunAnggaran);
    setPhase(baseline.settings.faseAnggaranAktif);
  };

  const handleInspectKegiatan = (kegiatanKode: string) => {
    setMonitoringKegiatanFilter(kegiatanKode);
    setActivePage('monitoring-subkegiatan');
  };

  if (!user) {
    return <LoginPage onLogin={handleLogin} />;
  }

  return (
    <div className="min-h-screen w-full max-w-full flex bg-[#f4f7fb] text-slate-900 overflow-x-clip">
      <Sidebar
        activePage={activePage}
        onSelectPage={setActivePage}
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
          selectedYear={selectedYear}
          onSelectYear={handleSelectYear}
          phase={phase}
          onChangePhase={setPhase}
          user={user}
          onLogout={handleLogout}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          sidebarCollapsed={sidebarCollapsed}
          onToggleSidebar={handleToggleSidebar}
          kegiatanWarningCount={warningSummary.totalPeringatan}
          targetPersen={warningSummary.targetPersen}
          onOpenWarnings={() => setWarningModalOpen(true)}
          syncEnabled={syncEnabled}
          isSyncing={isSyncing}
          lastSyncedAt={workspace.settings.lastSyncedAt}
          onSyncNow={() => {
            void handlePullSync();
          }}
        />

        <main className="flex-1 p-3 sm:p-4 lg:p-5 2xl:p-6 max-w-[1600px] w-full mx-auto min-w-0">
          {syncNotice && (
            <div
              className={`mb-4 flex items-center justify-between gap-3 px-4 py-2.5 rounded-lg border text-xs font-medium ${
                syncNotice.ok
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  : 'bg-red-50 border-red-200 text-red-800'
              }`}
            >
              <span>{syncNotice.text}</span>
              <button
                type="button"
                onClick={() => setSyncNotice(null)}
                className="text-xs font-bold opacity-70 hover:opacity-100"
              >
                Tutup
              </button>
            </div>
          )}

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
              onNavigate={setActivePage}
              isSyncing={isSyncing}
              onSyncNow={() => {
                void handlePullSync();
              }}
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
                activeSnapshot.id !== INITIAL_SNAPSHOT.id ||
                workspace.snapshots.length > 1
              }
              isSyncing={isSyncing}
              onSyncNow={() => {
                void handlePullSync();
              }}
              onSaveSettings={handleSaveSettings}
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
              activeSnapshotId={activeSnapshot.id}
              baselineSnapshotId={INITIAL_SNAPSHOT.id}
              user={user}
              onSelectSnapshot={handleSelectSnapshot}
              onDeleteSnapshot={handleDeleteSnapshot}
            />
          )}

          {activePage === 'pengaturan' && (
            <PengaturanPage
              settings={workspace.settings}
              snapshot={activeSnapshot}
              importHistory={workspace.importHistory}
              user={user}
              isSyncing={isSyncing}
              onSaveSettings={handleSaveSettings}
              onPullSync={handlePullSync}
              onResetBaseline={handleResetBaseline}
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
        onNavigate={setActivePage}
      />
    </div>
  );
}

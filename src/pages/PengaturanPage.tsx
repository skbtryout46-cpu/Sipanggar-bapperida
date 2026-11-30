import { useCallback, useEffect, useState } from 'react';
import {
  CloudUpload,
  DatabaseBackup,
  Download,
  KeyRound,
  RotateCcw,
  Save,
  ShieldCheck,
} from 'lucide-react';
import type {
  AppSettings,
  BackupRecordMeta,
  BudgetPhase,
  BudgetSnapshot,
  UserAccount,
} from '../types/budget';
import { syncSnapshotToRemote } from '../services/storageService';
import {
  changeUserPasswordApi,
  createBackupApi,
  downloadBackupApi,
  fetchBackupsApi,
  restoreBackupApi,
  type WorkspacePayload,
} from '../services/apiClient';
import { StorageNoticeBanner } from '../components/ui/StorageNoticeBanner';
import { formatTanggalWaktu, formatUkuranFile } from '../utils/formatters';

interface PengaturanPageProps {
  settings: AppSettings;
  snapshot: BudgetSnapshot;
  user: UserAccount;
  onSaveSettings: (
    updated: AppSettings,
    clearRemoteToken?: boolean,
  ) => Promise<void> | void;
  onResetBaseline: () => Promise<void> | void;
  onWorkspaceReplaced?: (workspace: WorkspacePayload) => void;
}

const BACKUP_TRIGGER_LABEL: Record<BackupRecordMeta['trigger'], string> = {
  otomatis_berkala: 'Otomatis Berkala',
  pra_perubahan: 'Pengaman Pra-Ubah',
  manual: 'Backup Manual',
};

export function PengaturanPage({
  settings,
  snapshot,
  user,
  onSaveSettings,
  onResetBaseline,
  onWorkspaceReplaced,
}: PengaturanPageProps) {
  const [form, setForm] = useState<AppSettings>(settings);
  const [clearToken, setClearToken] = useState(false);
  const [saveMessage, setSaveMessage] = useState('');
  const [syncMessage, setSyncMessage] = useState<{
    ok: boolean;
    text: string;
  } | null>(null);
  const [isSyncing, setIsSyncing] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);

  // State Backup & Pemulihan (Admin Only)
  const [backups, setBackups] = useState<BackupRecordMeta[]>([]);
  const [backupNote, setBackupNote] = useState('');
  const [backupBusy, setBackupBusy] = useState(false);
  const [backupFeedback, setBackupFeedback] = useState<{
    ok: boolean;
    text: string;
  } | null>(null);
  const [confirmRestoreId, setConfirmRestoreId] = useState<string | null>(null);

  // State Ubah Kata Sandi (Admin Only)
  const [pwTargetUserId, setPwTargetUserId] = useState<string>('usr-admin');
  const [currentAdminPw, setCurrentAdminPw] = useState('');
  const [newUserPw, setNewUserPw] = useState('');
  const [pwBusy, setPwBusy] = useState(false);
  const [pwFeedback, setPwFeedback] = useState<{
    ok: boolean;
    text: string;
  } | null>(null);

  const isAdmin = user.role === 'admin';

  useEffect(() => {
    setForm(settings);
    setClearToken(false);
  }, [settings]);

  const loadBackups = useCallback(async () => {
    if (!isAdmin) return;
    try {
      const list = await fetchBackupsApi();
      setBackups(list);
    } catch {
      // Abaikan jika sesi baru berakhir
    }
  }, [isAdmin]);

  useEffect(() => {
    loadBackups();
  }, [loadBackups]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) return;
    const clampedThreshold = Math.max(
      10,
      Math.min(100, Number(form.ambangRealisasiBaik) || 75),
    );
    await onSaveSettings(
      {
        ...form,
        ambangRealisasiBaik: clampedThreshold,
        ambangRealisasiRendahMax: clampedThreshold,
      },
      clearToken,
    );
    setClearToken(false);
    setSaveMessage('Pengaturan SIPANGGAR berhasil diperbarui.');
    setTimeout(() => setSaveMessage(''), 4000);
  };

  const handleRemoteSync = async () => {
    if (!isAdmin) return;
    setIsSyncing(true);
    setSyncMessage(null);
    const res = await syncSnapshotToRemote(snapshot, form);
    setIsSyncing(false);
    setSyncMessage({ ok: res.ok, text: res.message });
    if (res.ok) {
      const updated = { ...form, lastSyncedAt: new Date().toISOString() };
      setForm(updated);
      await onSaveSettings(updated, false);
    }
  };

  const handleCreateManualBackup = async () => {
    if (!isAdmin || backupBusy) return;
    setBackupBusy(true);
    setBackupFeedback(null);
    try {
      const res = await createBackupApi(backupNote.trim() || undefined);
      setBackups(res.backups);
      setBackupNote('');
      setBackupFeedback({
        ok: true,
        text: `Backup terverifikasi (${res.backup.id}) berhasil dibuat.`,
      });
    } catch (err) {
      setBackupFeedback({
        ok: false,
        text: err instanceof Error ? err.message : 'Gagal membuat backup.',
      });
    } finally {
      setBackupBusy(false);
    }
  };

  const handleDownloadBackup = async (id: string) => {
    try {
      await downloadBackupApi(id);
    } catch (err) {
      setBackupFeedback({
        ok: false,
        text: err instanceof Error ? err.message : 'Gagal mengunduh backup.',
      });
    }
  };

  const handleRestoreBackup = async (id: string) => {
    if (!isAdmin || backupBusy) return;
    setBackupBusy(true);
    setBackupFeedback(null);
    try {
      const res = await restoreBackupApi(id);
      setBackups(res.backups);
      setConfirmRestoreId(null);
      onWorkspaceReplaced?.(res.workspace);
      setBackupFeedback({
        ok: true,
        text: `Data anggaran berhasil dipulihkan dari backup ${id}.`,
      });
    } catch (err) {
      setBackupFeedback({
        ok: false,
        text: err instanceof Error ? err.message : 'Gagal memulihkan backup.',
      });
    } finally {
      setBackupBusy(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin || pwBusy) return;
    setPwBusy(true);
    setPwFeedback(null);
    try {
      const res = await changeUserPasswordApi(
        pwTargetUserId,
        currentAdminPw,
        newUserPw,
      );
      setCurrentAdminPw('');
      setNewUserPw('');
      setPwFeedback({ ok: true, text: res.message });
    } catch (err) {
      setPwFeedback({
        ok: false,
        text:
          err instanceof Error
            ? err.message
            : 'Gagal memperbarui kata sandi.',
      });
    } finally {
      setPwBusy(false);
    }
  };

  return (
    <div className="space-y-5 sm:space-y-6 w-full max-w-5xl">
      <StorageNoticeBanner settings={settings} />

      <form onSubmit={handleSubmit} className="space-y-5 sm:space-y-6">
        {/* Parameter Pemantauan */}
        <section className="bg-white rounded-xl border border-slate-200 p-4 sm:p-5 space-y-4">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Parameter Penilaian &amp; Instansi
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Mengatur ambang batas status penyerapan subkegiatan dan identitas pejabat penanda tangan laporan.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="set-ambang"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Ambang Batas Realisasi Baik (%)
              </label>
              <input
                id="set-ambang"
                type="number"
                min={10}
                max={100}
                disabled={!isAdmin}
                value={form.ambangRealisasiBaik}
                onChange={(e) =>
                  setForm({
                    ...form,
                    ambangRealisasiBaik: Number(e.target.value),
                  })
                }
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 disabled:bg-slate-100"
              />
              <p className="text-[11px] text-slate-500 mt-1">
                0% = Merah (Belum), &gt;0% s.d. &lt;{form.ambangRealisasiBaik}% =
                Oranye (Rendah), ≥{form.ambangRealisasiBaik}% = Hijau (Baik).
              </p>
            </div>

            <div>
              <label
                htmlFor="set-fase"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Fase Anggaran Default
              </label>
              <select
                id="set-fase"
                disabled={!isAdmin}
                value={form.faseAnggaranAktif}
                onChange={(e) =>
                  setForm({
                    ...form,
                    faseAnggaranAktif: e.target.value as BudgetPhase,
                  })
                }
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 bg-white disabled:bg-slate-100"
              >
                <option value="perubahan">Anggaran Perubahan</option>
                <option value="pergeseran2">Anggaran Pergeseran II</option>
                <option value="induk">Anggaran Induk</option>
              </select>
            </div>

            <div className="sm:col-span-2">
              <label
                htmlFor="set-instansi"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Nama Perangkat Daerah
              </label>
              <input
                id="set-instansi"
                type="text"
                disabled={!isAdmin}
                value={form.namaInstansi}
                onChange={(e) =>
                  setForm({ ...form, namaInstansi: e.target.value })
                }
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 disabled:bg-slate-100"
              />
            </div>

            <div>
              <label
                htmlFor="set-pa-nama"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Nama Pengguna Anggaran / Kepala Badan
              </label>
              <input
                id="set-pa-nama"
                type="text"
                disabled={!isAdmin}
                value={form.kepalaBadanNama}
                onChange={(e) =>
                  setForm({ ...form, kepalaBadanNama: e.target.value })
                }
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 disabled:bg-slate-100"
              />
            </div>

            <div>
              <label
                htmlFor="set-pa-nip"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                NIP Pengguna Anggaran
              </label>
              <input
                id="set-pa-nip"
                type="text"
                disabled={!isAdmin}
                value={form.kepalaBadanNip}
                onChange={(e) =>
                  setForm({ ...form, kepalaBadanNip: e.target.value })
                }
                className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-slate-300 disabled:bg-slate-100"
              />
            </div>
          </div>
        </section>

        {/* Konfigurasi Layanan Penyimpanan Eksternal (Admin Keuangan Only untuk Token/Sync) */}
        <section className="bg-white rounded-xl border border-slate-200 p-4 sm:p-5 space-y-4">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Layanan Penyimpanan &amp; Integrasi Backend
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Data anggaran disimpan pada server terautentikasi SIPANGGAR dengan backup berkala otomatis. Admin Keuangan dapat menghubungkan endpoint HTTPS Google Apps Script atau REST API instansi bila diperlukan.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {(
              [
                {
                  id: 'browser_local',
                  title: 'Server Internal SIPANGGAR',
                  desc: 'Penyimpanan terproteksi sesi & backup otomatis.',
                },
                {
                  id: 'apps_script',
                  title: 'Google Spreadsheet / Apps Script',
                  desc: 'Kirim snapshot via proxy HTTPS server.',
                },
                {
                  id: 'rest_api',
                  title: 'REST API Instansi',
                  desc: 'Hubungkan ke endpoint HTTPS basis data server.',
                },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                disabled={!isAdmin}
                onClick={() => setForm({ ...form, storageMode: opt.id })}
                className={`p-3.5 rounded-lg border text-left transition-colors ${
                  form.storageMode === opt.id
                    ? 'border-blue-600 bg-blue-50/70 text-slate-900'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                } disabled:opacity-60`}
              >
                <div className="text-xs font-bold">{opt.title}</div>
                <div className="text-[11px] text-slate-500 mt-1">{opt.desc}</div>
              </button>
            ))}
          </div>

          {isAdmin && form.storageMode !== 'browser_local' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
              <div className="sm:col-span-2">
                <label
                  htmlFor="set-url"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  URL Endpoint HTTPS (
                  {form.storageMode === 'apps_script'
                    ? 'Google Apps Script Web App URL'
                    : 'REST API Base URL'}
                  )
                </label>
                <input
                  id="set-url"
                  type="url"
                  value={form.remoteEndpointUrl}
                  onChange={(e) =>
                    setForm({ ...form, remoteEndpointUrl: e.target.value })
                  }
                  placeholder="https://script.google.com/macros/s/.../exec"
                  className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-slate-300"
                />
              </div>

              <div>
                <label
                  htmlFor="set-token"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Token Otorisasi Server (Opsional)
                </label>
                <input
                  id="set-token"
                  type="password"
                  value={form.remoteApiToken}
                  onChange={(e) => {
                    setForm({ ...form, remoteApiToken: e.target.value });
                    setClearToken(false);
                  }}
                  placeholder={
                    settings.hasRemoteApiToken && !clearToken
                      ? '•••••••••••• (Token tersimpan aman di server)'
                      : 'Masukkan Bearer token baru'
                  }
                  className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-slate-300"
                />
                {settings.hasRemoteApiToken && !clearToken && (
                  <button
                    type="button"
                    onClick={() => {
                      setClearToken(true);
                      setForm({ ...form, remoteApiToken: '' });
                    }}
                    className="mt-1 text-[11px] font-semibold text-red-700 hover:underline"
                  >
                    Hapus token tersimpan saat simpan
                  </button>
                )}
              </div>

              <div className="flex items-end">
                <button
                  type="button"
                  disabled={isSyncing}
                  onClick={handleRemoteSync}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold border border-blue-200 bg-blue-50 text-blue-900 hover:bg-blue-100 disabled:opacity-50"
                >
                  <CloudUpload className="w-4 h-4" />
                  <span>
                    {isSyncing ? 'Mengirim...' : 'Uji & Sinkronkan Snapshot'}
                  </span>
                </button>
              </div>
            </div>
          )}

          {syncMessage && (
            <div
              className={`p-3 rounded-lg text-xs font-medium border ${
                syncMessage.ok
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : 'bg-red-50 border-red-200 text-red-700'
              }`}
            >
              {syncMessage.text}
            </div>
          )}
        </section>

        {isAdmin && (
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <button
                type="submit"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg text-xs font-bold bg-[#0f2447] text-white hover:bg-blue-900 transition-colors"
              >
                <Save className="w-4 h-4" />
                <span>Simpan Pengaturan</span>
              </button>
              {saveMessage && (
                <span className="text-xs font-semibold text-emerald-700">
                  {saveMessage}
                </span>
              )}
            </div>

            {!confirmReset ? (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold border border-red-200 text-red-700 hover:bg-red-50"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Pulihkan Data Awal Resmi</span>
              </button>
            ) : (
              <div className="flex flex-wrap items-center gap-2 bg-red-50 border border-red-200 px-3 py-2 rounded-lg">
                <span className="text-xs font-medium text-red-800">
                  Kembalikan ke data baseline awal?
                </span>
                <button
                  type="button"
                  onClick={async () => {
                    await onResetBaseline();
                    setConfirmReset(false);
                    loadBackups();
                  }}
                  className="px-2.5 py-1 rounded text-xs font-bold bg-red-700 text-white hover:bg-red-800"
                >
                  Ya, Pulihkan
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="px-2.5 py-1 rounded text-xs font-semibold bg-white border border-slate-200 text-slate-700"
                >
                  Batal
                </button>
              </div>
            )}
          </div>
        )}
      </form>

      {/* Backup Berkala & Pemulihan Data (Admin Only) */}
      {isAdmin && (
        <section className="bg-white rounded-xl border border-slate-200 p-4 sm:p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <div className="p-2 rounded-lg bg-blue-50 text-blue-900 shrink-0">
                <DatabaseBackup className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Backup Data Berkala &amp; Pemulihan
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Server membuat backup otomatis setiap 30 menit serta sebelum impor, penghapusan, atau pemulihan data dengan verifikasi integritas SHA-256.
                </p>
              </div>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-2.5">
            <input
              type="text"
              value={backupNote}
              onChange={(e) => setBackupNote(e.target.value)}
              placeholder="Catatan backup manual (opsional)..."
              className="flex-1 px-3 py-2 text-xs rounded-lg border border-slate-300"
            />
            <button
              type="button"
              disabled={backupBusy}
              onClick={handleCreateManualBackup}
              className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg text-xs font-bold bg-[#0f2447] text-white hover:bg-blue-900 disabled:opacity-50 whitespace-nowrap"
            >
              <ShieldCheck className="w-4 h-4" />
              <span>{backupBusy ? 'Memproses...' : 'Buat Backup Sekarang'}</span>
            </button>
          </div>

          {backupFeedback && (
            <div
              className={`p-3 rounded-lg text-xs font-medium border ${
                backupFeedback.ok
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : 'bg-red-50 border-red-200 text-red-700'
              }`}
            >
              {backupFeedback.text}
            </div>
          )}

          <div className="overflow-x-auto border border-slate-200 rounded-lg max-h-72">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="sticky top-0 bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                <tr>
                  <th className="py-2 px-3 whitespace-nowrap">Waktu Backup</th>
                  <th className="py-2 px-3">Jenis / Catatan</th>
                  <th className="py-2 px-3 whitespace-nowrap">Data &amp; Ukuran</th>
                  <th className="py-2 px-3">Integritas</th>
                  <th className="py-2 px-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {backups.length === 0 ? (
                  <tr>
                    <td
                      colSpan={5}
                      className="py-6 text-center text-slate-500"
                    >
                      Belum ada arsip backup tersimpan.
                    </td>
                  </tr>
                ) : (
                  backups.map((b) => (
                    <tr key={b.id} className="hover:bg-slate-50/70">
                      <td className="py-2 px-3 font-mono tabular-nums whitespace-nowrap text-slate-700">
                        {formatTanggalWaktu(b.createdAt)}
                      </td>
                      <td className="py-2 px-3">
                        <div className="font-semibold text-slate-900">
                          {BACKUP_TRIGGER_LABEL[b.trigger]}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {b.note} · oleh {b.createdBy}
                        </div>
                      </td>
                      <td className="py-2 px-3 font-mono whitespace-nowrap text-slate-700">
                        {b.snapshotCount} snap · {formatUkuranFile(b.sizeBytes)}
                      </td>
                      <td className="py-2 px-3 font-mono text-[11px] text-slate-500">
                        {b.checksumSha256.slice(0, 12)}…
                      </td>
                      <td className="py-2 px-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleDownloadBackup(b.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 text-[11px] font-semibold"
                          >
                            <Download className="w-3 h-3" />
                            <span>Unduh</span>
                          </button>

                          {confirmRestoreId === b.id ? (
                            <>
                              <button
                                type="button"
                                disabled={backupBusy}
                                onClick={() => handleRestoreBackup(b.id)}
                                className="px-2.5 py-1 rounded bg-amber-700 text-white hover:bg-amber-800 text-[11px] font-bold"
                              >
                                Ya, Pulihkan
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmRestoreId(null)}
                                className="px-2 py-1 rounded border border-slate-200 bg-white text-slate-700 text-[11px]"
                              >
                                Batal
                              </button>
                            </>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmRestoreId(b.id)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-amber-200 bg-amber-50 text-amber-900 hover:bg-amber-100 text-[11px] font-semibold"
                            >
                              <RotateCcw className="w-3 h-3" />
                              <span>Pulihkan</span>
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Pembaruan Kata Sandi Akun (Admin Only) */}
      {isAdmin && (
        <section className="bg-white rounded-xl border border-slate-200 p-4 sm:p-5 space-y-4">
          <div className="flex items-start gap-2.5">
            <div className="p-2 rounded-lg bg-slate-100 text-slate-800 shrink-0">
              <KeyRound className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Pembaruan Kata Sandi Akun SIPANGGAR
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Admin Keuangan dapat memperbarui kata sandi akun Admin maupun Pimpinan. Perubahan akan otomatis mengakhiri sesi lain akun terkait.
              </p>
            </div>
          </div>

          <form
            onSubmit={handleChangePassword}
            className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end"
          >
            <div>
              <label
                htmlFor="pw-target"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Akun Target
              </label>
              <select
                id="pw-target"
                value={pwTargetUserId}
                onChange={(e) => setPwTargetUserId(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 bg-white"
              >
                <option value="usr-admin">
                  Admin Keuangan (keuangan.bapperida)
                </option>
                <option value="usr-pimpinan">Pimpinan (kaban.bapperida)</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="pw-current"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Kata Sandi Admin Saat Ini
              </label>
              <input
                id="pw-current"
                type="password"
                autoComplete="current-password"
                value={currentAdminPw}
                onChange={(e) => setCurrentAdminPw(e.target.value)}
                required
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300"
              />
            </div>

            <div>
              <label
                htmlFor="pw-new"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Kata Sandi Baru (Min. 8 huruf &amp; angka)
              </label>
              <input
                id="pw-new"
                type="password"
                autoComplete="new-password"
                value={newUserPw}
                onChange={(e) => setNewUserPw(e.target.value)}
                required
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300"
              />
            </div>

            <div className="sm:col-span-3 flex flex-wrap items-center gap-3">
              <button
                type="submit"
                disabled={pwBusy}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold bg-[#0f2447] text-white hover:bg-blue-900 disabled:opacity-50"
              >
                <KeyRound className="w-3.5 h-3.5" />
                <span>{pwBusy ? 'Memperbarui...' : 'Perbarui Kata Sandi'}</span>
              </button>
              {pwFeedback && (
                <span
                  className={`text-xs font-semibold ${
                    pwFeedback.ok ? 'text-emerald-700' : 'text-red-700'
                  }`}
                >
                  {pwFeedback.text}
                </span>
              )}
            </div>
          </form>
        </section>
      )}
    </div>
  );
}

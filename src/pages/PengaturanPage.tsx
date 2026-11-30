import { useState } from 'react';
import { CloudUpload, RotateCcw, Save } from 'lucide-react';
import {
  AppSettings,
  BudgetPhase,
  BudgetSnapshot,
  UserAccount,
} from '../types/budget';
import { syncSnapshotToRemote } from '../services/storageService';
import { StorageNoticeBanner } from '../components/ui/StorageNoticeBanner';

interface PengaturanPageProps {
  settings: AppSettings;
  snapshot: BudgetSnapshot;
  user: UserAccount;
  onSaveSettings: (updated: AppSettings) => void;
  onResetBaseline: () => void;
}

export function PengaturanPage({
  settings,
  snapshot,
  user,
  onSaveSettings,
  onResetBaseline,
}: PengaturanPageProps) {
  const [form, setForm] = useState<AppSettings>(settings);
  const [saveMessage, setSaveMessage] = useState('');
  const [syncMessage, setSyncMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [isSyncing, setIsSyncing] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);

  const isAdmin = user.role === 'admin';

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) return;
    const clampedThreshold = Math.max(10, Math.min(100, Number(form.ambangRealisasiBaik) || 75));
    onSaveSettings({
      ...form,
      ambangRealisasiBaik: clampedThreshold,
      ambangRealisasiRendahMax: clampedThreshold,
    });
    setSaveMessage('Pengaturan SIPANGGAR berhasil diperbarui.');
    setTimeout(() => setSaveMessage(''), 4000);
  };

  const handleRemoteSync = async () => {
    setIsSyncing(true);
    setSyncMessage(null);
    const res = await syncSnapshotToRemote(snapshot, form);
    setIsSyncing(false);
    setSyncMessage({ ok: res.ok, text: res.message });
    if (res.ok) {
      const updated = { ...form, lastSyncedAt: new Date().toISOString() };
      setForm(updated);
      onSaveSettings(updated);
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
              <label htmlFor="set-ambang" className="block text-xs font-semibold text-slate-700 mb-1">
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
                  setForm({ ...form, ambangRealisasiBaik: Number(e.target.value) })
                }
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 disabled:bg-slate-100"
              />
              <p className="text-[11px] text-slate-500 mt-1">
                0% = Merah (Belum), &gt;0% s.d. &lt;{form.ambangRealisasiBaik}% = Oranye (Rendah), ≥{form.ambangRealisasiBaik}% = Hijau (Baik).
              </p>
            </div>

            <div>
              <label htmlFor="set-fase" className="block text-xs font-semibold text-slate-700 mb-1">
                Fase Anggaran Default
              </label>
              <select
                id="set-fase"
                disabled={!isAdmin}
                value={form.faseAnggaranAktif}
                onChange={(e) =>
                  setForm({ ...form, faseAnggaranAktif: e.target.value as BudgetPhase })
                }
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 bg-white disabled:bg-slate-100"
              >
                <option value="perubahan">Anggaran Perubahan</option>
                <option value="pergeseran2">Anggaran Pergeseran II</option>
                <option value="induk">Anggaran Induk</option>
              </select>
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="set-instansi" className="block text-xs font-semibold text-slate-700 mb-1">
                Nama Perangkat Daerah
              </label>
              <input
                id="set-instansi"
                type="text"
                disabled={!isAdmin}
                value={form.namaInstansi}
                onChange={(e) => setForm({ ...form, namaInstansi: e.target.value })}
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 disabled:bg-slate-100"
              />
            </div>

            <div>
              <label htmlFor="set-pa-nama" className="block text-xs font-semibold text-slate-700 mb-1">
                Nama Pengguna Anggaran / Kepala Badan
              </label>
              <input
                id="set-pa-nama"
                type="text"
                disabled={!isAdmin}
                value={form.kepalaBadanNama}
                onChange={(e) => setForm({ ...form, kepalaBadanNama: e.target.value })}
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 disabled:bg-slate-100"
              />
            </div>

            <div>
              <label htmlFor="set-pa-nip" className="block text-xs font-semibold text-slate-700 mb-1">
                NIP Pengguna Anggaran
              </label>
              <input
                id="set-pa-nip"
                type="text"
                disabled={!isAdmin}
                value={form.kepalaBadanNip}
                onChange={(e) => setForm({ ...form, kepalaBadanNip: e.target.value })}
                className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-slate-300 disabled:bg-slate-100"
              />
            </div>
          </div>
        </section>

        {/* Konfigurasi Layanan Penyimpanan Eksternal */}
        <section className="bg-white rounded-xl border border-slate-200 p-4 sm:p-5 space-y-4">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Layanan Penyimpanan &amp; Integrasi Backend
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Secara bawaan data disimpan di penyimpanan sementara browser (LocalStorage). Hubungkan ke Google Apps Script Web App atau REST API backend bila tersedia untuk sinkronisasi permanen lintas perangkat.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {(
              [
                {
                  id: 'browser_local',
                  title: 'Browser LocalStorage',
                  desc: 'Penyimpanan sementara pada peramban ini.',
                },
                {
                  id: 'apps_script',
                  title: 'Google Spreadsheet / Apps Script',
                  desc: 'Kirim snapshot ke Web App Google Apps Script.',
                },
                {
                  id: 'rest_api',
                  title: 'REST API Instansi',
                  desc: 'Hubungkan ke endpoint basis data server.',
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

          {form.storageMode !== 'browser_local' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
              <div className="sm:col-span-2">
                <label htmlFor="set-url" className="block text-xs font-semibold text-slate-700 mb-1">
                  URL Endpoint ({form.storageMode === 'apps_script' ? 'Google Apps Script Web App URL' : 'REST API Base URL'})
                </label>
                <input
                  id="set-url"
                  type="url"
                  disabled={!isAdmin}
                  value={form.remoteEndpointUrl}
                  onChange={(e) =>
                    setForm({ ...form, remoteEndpointUrl: e.target.value })
                  }
                  placeholder="https://script.google.com/macros/s/.../exec"
                  className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-slate-300"
                />
              </div>

              <div>
                <label htmlFor="set-token" className="block text-xs font-semibold text-slate-700 mb-1">
                  Token Otorisasi (Opsional)
                </label>
                <input
                  id="set-token"
                  type="password"
                  disabled={!isAdmin}
                  value={form.remoteApiToken}
                  onChange={(e) =>
                    setForm({ ...form, remoteApiToken: e.target.value })
                  }
                  placeholder="Bearer token"
                  className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-slate-300"
                />
              </div>

              <div className="flex items-end">
                <button
                  type="button"
                  disabled={!isAdmin || isSyncing}
                  onClick={handleRemoteSync}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold border border-blue-200 bg-blue-50 text-blue-900 hover:bg-blue-100 disabled:opacity-50"
                >
                  <CloudUpload className="w-4 h-4" />
                  <span>{isSyncing ? 'Mengirim...' : 'Uji & Sinkronkan Snapshot'}</span>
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
                  onClick={() => {
                    onResetBaseline();
                    setConfirmReset(false);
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
    </div>
  );
}

import { useState } from 'react';
import {
  Check,
  CloudDownload,
  CloudUpload,
  Code2,
  Copy,
  Link2,
  RotateCcw,
  Save,
  Share2,
} from 'lucide-react';
import {
  AppSettings,
  BudgetPhase,
  BudgetSnapshot,
  ImportHistoryEntry,
  UserAccount,
} from '../types/budget';
import {
  buildShareableSyncUrl,
  GOOGLE_APPS_SCRIPT_TEMPLATE,
  syncSnapshotToRemote,
} from '../services/storageService';
import { normalizeGoogleSheetsCsvUrl } from '../utils/excelParser';
import { StorageNoticeBanner } from '../components/ui/StorageNoticeBanner';

interface PengaturanPageProps {
  settings: AppSettings;
  snapshot: BudgetSnapshot;
  importHistory: ImportHistoryEntry[];
  user: UserAccount;
  isSyncing?: boolean;
  onSaveSettings: (updated: AppSettings) => void;
  onPullSync: (overrideSettings?: AppSettings) => Promise<{ ok: boolean; message: string }>;
  onResetBaseline: () => void;
}

export function PengaturanPage({
  settings,
  snapshot,
  importHistory,
  user,
  isSyncing = false,
  onSaveSettings,
  onPullSync,
  onResetBaseline,
}: PengaturanPageProps) {
  const [form, setForm] = useState<AppSettings>(settings);
  const [saveMessage, setSaveMessage] = useState('');
  const [syncMessage, setSyncMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [isPushing, setIsPushing] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [copiedShareUrl, setCopiedShareUrl] = useState(false);
  const [showScriptCode, setShowScriptCode] = useState(false);
  const [copiedScript, setCopiedScript] = useState(false);

  const isAdmin = user.role === 'admin';

  const getNormalizedSettings = (source: AppSettings): AppSettings => {
    const trimmedUrl = source.remoteEndpointUrl.trim();
    const resolvedUrl =
      source.storageMode === 'google_sheet_csv' && trimmedUrl
        ? normalizeGoogleSheetsCsvUrl(trimmedUrl)
        : trimmedUrl;
    return {
      ...source,
      remoteEndpointUrl: resolvedUrl,
    };
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) return;
    const clampedThreshold = Math.max(10, Math.min(100, Number(form.ambangRealisasiBaik) || 75));
    const normalized = getNormalizedSettings({
      ...form,
      ambangRealisasiBaik: clampedThreshold,
      ambangRealisasiRendahMax: clampedThreshold,
    });
    setForm(normalized);
    onSaveSettings(normalized);
    setSaveMessage('Pengaturan SIPANGGAR berhasil disimpan.');
    setTimeout(() => setSaveMessage(''), 4000);
  };

  const handlePullNow = async () => {
    setSyncMessage(null);
    const normalized = getNormalizedSettings(form);
    setForm(normalized);
    if (isAdmin) {
      onSaveSettings(normalized);
    }
    const res = await onPullSync(normalized);
    setSyncMessage({ ok: res.ok, text: res.message });
  };

  const handlePushNow = async () => {
    if (!isAdmin) return;
    const normalized = getNormalizedSettings(form);
    setForm(normalized);
    onSaveSettings(normalized);

    setIsPushing(true);
    setSyncMessage(null);
    const res = await syncSnapshotToRemote(snapshot, normalized, importHistory);
    setIsPushing(false);
    setSyncMessage({ ok: res.ok, text: res.message });
    if (res.ok) {
      const updated = { ...normalized, lastSyncedAt: new Date().toISOString() };
      setForm(updated);
      onSaveSettings(updated);
    }
  };

  const normalizedForShare = getNormalizedSettings(form);
  const shareableUrl = buildShareableSyncUrl(normalizedForShare);

  const handleCopyShareUrl = async () => {
    if (!shareableUrl) return;
    try {
      await navigator.clipboard.writeText(shareableUrl);
      setCopiedShareUrl(true);
      setTimeout(() => setCopiedShareUrl(false), 2500);
    } catch {
      // Abaikan jika clipboard diblokir browser
    }
  };

  const handleCopyScript = async () => {
    try {
      await navigator.clipboard.writeText(GOOGLE_APPS_SCRIPT_TEMPLATE);
      setCopiedScript(true);
      setTimeout(() => setCopiedScript(false), 2500);
    } catch {
      // Abaikan jika clipboard diblokir browser
    }
  };

  return (
    <div className="space-y-5 sm:space-y-6 w-full max-w-5xl">
      <StorageNoticeBanner
        settings={settings}
        isSyncing={isSyncing}
        onSyncNow={() => {
          void handlePullNow();
        }}
      />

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

        {/* Konfigurasi Sinkronisasi Lintas Perangkat */}
        <section className="bg-white rounded-xl border border-slate-200 p-4 sm:p-5 space-y-4">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Sinkronisasi Lintas Perangkat (Admin &amp; Pimpinan)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
              Pilih cara menghubungkan data antar perangkat. Untuk penggunaan paling praktis tanpa server, masukkan kertas kerja Excel Anda ke <strong>Google Spreadsheet</strong> lalu pilih mode <strong>Google Spreadsheet (Live CSV)</strong>.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {(
              [
                {
                  id: 'browser_local',
                  title: 'Browser LocalStorage',
                  desc: 'Hanya tersimpan di browser perangkat ini saja.',
                },
                {
                  id: 'google_sheet_csv',
                  title: 'Google Spreadsheet (Live CSV)',
                  desc: 'Paling mudah! Semua perangkat otomatis tarik data terbaru dari Google Sheets.',
                },
                {
                  id: 'apps_script',
                  title: 'Google Apps Script (2-Arah)',
                  desc: 'Upload Excel di aplikasi langsung tersimpan & sinkron antar perangkat.',
                },
                {
                  id: 'rest_api',
                  title: 'REST API Instansi',
                  desc: 'Hubungkan ke endpoint basis data server internal.',
                },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                disabled={!isAdmin}
                onClick={() => {
                  setSyncMessage(null);
                  setForm({ ...form, storageMode: opt.id });
                }}
                className={`p-3.5 rounded-lg border text-left transition-colors ${
                  form.storageMode === opt.id
                    ? 'border-blue-600 bg-blue-50/70 text-slate-900 ring-1 ring-blue-600'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                } disabled:opacity-60`}
              >
                <div className="text-xs font-bold">{opt.title}</div>
                <div className="text-[11px] text-slate-500 mt-1 leading-snug">{opt.desc}</div>
              </button>
            ))}
          </div>

          {form.storageMode !== 'browser_local' && (
            <div className="space-y-4 pt-2 border-t border-slate-100">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className={form.storageMode === 'google_sheet_csv' ? 'sm:col-span-2' : 'sm:col-span-2'}>
                  <label htmlFor="set-url" className="block text-xs font-semibold text-slate-700 mb-1">
                    {form.storageMode === 'google_sheet_csv'
                      ? 'Tautan Google Spreadsheet (Publikasikan ke web → CSV)'
                      : form.storageMode === 'apps_script'
                        ? 'Google Apps Script Web App URL (/exec)'
                        : 'REST API Base URL'}
                  </label>
                  <div className="relative">
                    <Link2 className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      id="set-url"
                      type="url"
                      disabled={!isAdmin}
                      value={form.remoteEndpointUrl}
                      onChange={(e) =>
                        setForm({ ...form, remoteEndpointUrl: e.target.value })
                      }
                      placeholder={
                        form.storageMode === 'google_sheet_csv'
                          ? 'https://docs.google.com/spreadsheets/d/e/.../pub?output=csv'
                          : form.storageMode === 'apps_script'
                            ? 'https://script.google.com/macros/s/.../exec'
                            : 'https://api.instansi.go.id/sipanggar/snapshot'
                      }
                      className="w-full pl-9 pr-3 py-2 text-xs font-mono rounded-lg border border-slate-300 disabled:bg-slate-100"
                    />
                  </div>
                </div>

                {(form.storageMode === 'apps_script' || form.storageMode === 'rest_api') && (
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
                      placeholder="Kosongkan jika tidak menggunakan token"
                      className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-slate-300 disabled:bg-slate-100"
                    />
                  </div>
                )}

                <div className="flex flex-wrap items-end gap-2 sm:col-span-2">
                  <button
                    type="button"
                    disabled={isSyncing || !form.remoteEndpointUrl.trim()}
                    onClick={() => {
                      void handlePullNow();
                    }}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold bg-[#0f2447] text-white hover:bg-blue-900 disabled:opacity-50"
                  >
                    <CloudDownload className="w-4 h-4" />
                    <span>
                      {isSyncing ? 'Menarik Data...' : 'Tarik & Sinkronkan Data Terbaru'}
                    </span>
                  </button>

                  {isAdmin &&
                    (form.storageMode === 'apps_script' || form.storageMode === 'rest_api') && (
                      <button
                        type="button"
                        disabled={isPushing || !form.remoteEndpointUrl.trim()}
                        onClick={() => {
                          void handlePushNow();
                        }}
                        className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold border border-blue-200 bg-blue-50 text-blue-900 hover:bg-blue-100 disabled:opacity-50"
                      >
                        <CloudUpload className="w-4 h-4" />
                        <span>
                          {isPushing ? 'Mengirim...' : 'Kirim Data Saat Ini ke Cloud'}
                        </span>
                      </button>
                    )}
                </div>
              </div>

              {form.storageMode === 'google_sheet_csv' && (
                <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 text-[11px] text-slate-600 space-y-1">
                  <div className="font-bold text-slate-800">
                    Panduan Singkat Sinkronisasi Google Spreadsheet (CSV):
                  </div>
                  <div>1. Buka kertas kerja Anda di <strong>Google Sheets</strong> (1 sheet data berformat Template SIPANGGAR atau Hierarki LPJ).</div>
                  <div>2. Klik <strong>File → Bagikan → Publikasikan ke web</strong>, pilih sheet data &amp; ubah format menjadi <strong>Nilai yang dipisahkan koma (.csv)</strong>.</div>
                  <div>3. Tempel link tersebut di atas lalu klik <strong>Tarik &amp; Sinkronkan</strong> &amp; <strong>Simpan Pengaturan</strong>. Setiap kali ada perubahan angka di Google Sheets, semua perangkat tinggal refresh atau klik tombol <strong>Sinkronkan</strong>.</div>
                </div>
              )}

              {form.storageMode === 'apps_script' && (
                <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 text-xs space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="font-bold text-slate-800">
                      Panduan Google Apps Script (Sinkronisasi 2-Arah Otomatis):
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowScriptCode((prev) => !prev)}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-semibold bg-white border border-slate-300 text-slate-800 hover:bg-slate-100"
                    >
                      <Code2 className="w-3.5 h-3.5" />
                      <span>{showScriptCode ? 'Sembunyikan Kode Script' : 'Lihat Kode Google Apps Script'}</span>
                    </button>
                  </div>
                  <p className="text-[11px] text-slate-600 leading-relaxed">
                    Buka Google Spreadsheet Anda → klik <strong>Ekstensi → Apps Script</strong> → tempel kode di bawah → klik <strong>Terapkan → Deployment baru → Aplikasi Web</strong> (Akses: <em>Siapa saja</em>), lalu tempel URL <code className="font-mono">/exec</code> ke kolom di atas.
                  </p>

                  {showScriptCode && (
                    <div className="space-y-2">
                      <div className="flex justify-end">
                        <button
                          type="button"
                          onClick={() => {
                            void handleCopyScript();
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-[11px] font-semibold bg-[#0f2447] text-white hover:bg-blue-900"
                        >
                          {copiedScript ? (
                            <>
                              <Check className="w-3.5 h-3.5 text-emerald-300" />
                              <span>Kode Tersalin</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3.5 h-3.5" />
                              <span>Salin Kode Script</span>
                            </>
                          )}
                        </button>
                      </div>
                      <pre className="p-3 rounded-lg bg-slate-900 text-slate-100 text-[11px] font-mono overflow-x-auto max-h-60 leading-relaxed">
                        {GOOGLE_APPS_SCRIPT_TEMPLATE}
                      </pre>
                    </div>
                  )}
                </div>
              )}

              {/* Kotak Bagikan Link ke Pimpinan / Perangkat Lain */}
              {shareableUrl && (
                <div className="p-3.5 rounded-lg bg-blue-50/70 border border-blue-200 space-y-2">
                  <div className="flex items-center gap-2 text-xs font-bold text-blue-950">
                    <Share2 className="w-4 h-4 text-blue-700 shrink-0" />
                    <span>Tautan Sinkronisasi Lintas Perangkat (Untuk Pimpinan / HP Lain)</span>
                  </div>
                  <p className="text-[11px] text-blue-900/90 leading-relaxed">
                    Kirimkan tautan ini ke perangkat Pimpinan atau staf lain. Saat tautan dibuka <strong>1 kali saja</strong>, perangkat tersebut langsung menyimpan koneksi Google Spreadsheet ini dan otomatis memperbarui data setiap kali dibuka.
                  </p>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="text"
                      readOnly
                      value={shareableUrl}
                      onClick={(e) => (e.target as HTMLInputElement).select()}
                      className="flex-1 px-3 py-2 text-[11px] font-mono rounded-lg border border-blue-200 bg-white text-slate-800"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        void handleCopyShareUrl();
                      }}
                      className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold bg-blue-700 text-white hover:bg-blue-800 whitespace-nowrap"
                    >
                      {copiedShareUrl ? (
                        <>
                          <Check className="w-3.5 h-3.5" />
                          <span>Tautan Tersalin!</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          <span>Salin Tautan Pimpinan</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              )}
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

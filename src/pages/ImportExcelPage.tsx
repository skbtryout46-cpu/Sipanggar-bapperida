import { useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  Download,
  FileSpreadsheet,
  Link2,
  Lock,
  Share2,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  AppSettings,
  BudgetPhase,
  BudgetSnapshot,
  ImportHistoryEntry,
  ParsedExcelRowResult,
  SnapshotDiffSummary,
  UserAccount,
} from '../types/budget';
import {
  computeSnapshotDiff,
  summarizeGlobals,
  summarizePrograms,
} from '../utils/budgetAnalytics';
import {
  downloadExcelTemplate,
  normalizeGoogleSheetsCsvUrl,
  parseExcelWorkbook,
  parseSpreadsheetFromUrl,
} from '../utils/excelParser';
import { buildShareableSyncUrl } from '../services/storageService';
import { formatRupiah, formatUkuranFile } from '../utils/formatters';
import { StorageNoticeBanner } from '../components/ui/StorageNoticeBanner';

interface ImportExcelPageProps {
  currentSnapshot: BudgetSnapshot;
  phase: BudgetPhase;
  settings: AppSettings;
  user: UserAccount;
  canDeleteCurrentSnapshot?: boolean;
  isSyncing?: boolean;
  onSyncNow?: () => void;
  onSaveSettings?: (updated: AppSettings) => void;
  onCommitImport: (
    newSnapshot: BudgetSnapshot,
    historyEntry: ImportHistoryEntry,
  ) => Promise<void> | void;
  onDeleteSnapshot?: (snapshotId: string) => Promise<void> | void;
}

export function ImportExcelPage({
  currentSnapshot,
  phase,
  settings,
  user,
  canDeleteCurrentSnapshot = false,
  isSyncing = false,
  onSyncNow,
  onSaveSettings,
  onCommitImport,
  onDeleteSnapshot,
}: ImportExcelPageProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [importMode, setImportMode] = useState<'file' | 'gsheet'>('file');
  const [sheetUrl, setSheetUrl] = useState<string>(
    settings.storageMode === 'google_sheet_csv' ? settings.remoteEndpointUrl : '',
  );
  const [enableLiveSheetSync, setEnableLiveSheetSync] = useState<boolean>(true);
  const [copiedSyncLink, setCopiedSyncLink] = useState<boolean>(false);
  const [sourceMeta, setSourceMeta] = useState<{ name: string; bytes: number } | null>(null);
  const [tahunAnggaran, setTahunAnggaran] = useState<number>(
    currentSnapshot.tahunAnggaran,
  );
  const [catatan, setCatatan] = useState<string>('');
  const [isParsing, setIsParsing] = useState<boolean>(false);
  const [parseResult, setParseResult] = useState<ParsedExcelRowResult | null>(
    null,
  );
  const [diffSummary, setDiffSummary] = useState<SnapshotDiffSummary | null>(
    null,
  );
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [actionError, setActionError] = useState<string>('');
  const [successNotice, setSuccessNotice] = useState<string>('');
  const [confirmDeleteActive, setConfirmDeleteActive] = useState<boolean>(false);

  const handleClearDraft = () => {
    setSourceMeta(null);
    setParseResult(null);
    setDiffSummary(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleFileSelected = async (file: File | undefined) => {
    if (!file) return;
    setSourceMeta({ name: file.name, bytes: file.size });
    setSuccessNotice('');
    setIsParsing(true);

    try {
      const result = await parseExcelWorkbook(file);
      setParseResult(result);
      if (result.items.length > 0 && result.errors.length === 0) {
        setDiffSummary(
          computeSnapshotDiff(currentSnapshot, result.items, phase),
        );
      } else {
        setDiffSummary(null);
      }
    } finally {
      setIsParsing(false);
    }
  };

  const handleFetchGoogleSheet = async () => {
    setSuccessNotice('');
    setIsParsing(true);
    try {
      const { result, sourceLabel, byteLength } = await parseSpreadsheetFromUrl(sheetUrl, {
        cacheBust: true,
      });
      setSourceMeta({ name: sourceLabel, bytes: byteLength });
      setParseResult(result);
      if (result.items.length > 0 && result.errors.length === 0) {
        setDiffSummary(
          computeSnapshotDiff(currentSnapshot, result.items, phase),
        );
      } else {
        setDiffSummary(null);
      }
    } finally {
      setIsParsing(false);
    }
  };

  const handleCommit = async () => {
    if (!parseResult || !sourceMeta || parseResult.items.length === 0 || !diffSummary || isSaving) {
      return;
    }
    setActionError('');
    setIsSaving(true);

    const now = new Date();
    const nowIso = now.toISOString();
    const snapshotId = `snap-${tahunAnggaran}-${Date.now()}`;
    const totals = summarizeGlobals(parseResult.items, phase);
    const defaultPeriodeLabel = `Tahun Berjalan ${tahunAnggaran}`;

    const newSnapshot: BudgetSnapshot = {
      id: snapshotId,
      tahunAnggaran,
      periodeLabel: defaultPeriodeLabel,
      bulanPelaporan: now.getMonth() + 1,
      triwulan: 'TW4',
      sumberBerkas: sourceMeta.name,
      tanggalDiperbarui: nowIso,
      diperbaruiOleh: user.namaLengkap,
      catatan:
        catatan.trim() ||
        `Pembaruan kertas kerja spreadsheet (${parseResult.items.length} rekening belanja).`,
      items: parseResult.items,
      quarterlyHistorisLengkap: false,
      quarterlyData: [
        {
          triwulan: 'TW1',
          label: 'Triwulan I',
          rentangBulan: 'Januari – Maret',
          paguTarget: Math.round(totals.paguAktif * 0.25),
          realisasiBulanBerjalan: null,
          realisasiKumulatif: null,
          tervalidasi: false,
        },
        {
          triwulan: 'TW2',
          label: 'Triwulan II',
          rentangBulan: 'April – Juni',
          paguTarget: Math.round(totals.paguAktif * 0.25),
          realisasiBulanBerjalan: null,
          realisasiKumulatif: null,
          tervalidasi: false,
        },
        {
          triwulan: 'TW3',
          label: 'Triwulan III',
          rentangBulan: 'Juli – September',
          paguTarget: Math.round(totals.paguAktif * 0.25),
          realisasiBulanBerjalan: null,
          realisasiKumulatif: null,
          tervalidasi: false,
        },
        {
          triwulan: 'TW4',
          label: 'Triwulan IV',
          rentangBulan: 'Oktober – Desember',
          paguTarget: totals.paguAktif,
          realisasiBulanBerjalan: null,
          realisasiKumulatif: totals.realisasi,
          tervalidasi: true,
        },
      ],
      cashReconciliation: currentSnapshot.cashReconciliation,
    };

    const historyEntry: ImportHistoryEntry = {
      id: `imp-${Date.now()}`,
      snapshotId,
      namaFile: sourceMeta.name,
      ukuranFileBytes: sourceMeta.bytes,
      tahunAnggaran,
      periodeLabel: defaultPeriodeLabel,
      tanggalImpor: nowIso,
      olehNama: user.namaLengkap,
      olehJabatan: user.jabatan,
      jumlahBarisValid: parseResult.items.length,
      jumlahPeringatan: parseResult.warnings.length,
      totalPagu: totals.paguAktif,
      totalRealisasi: totals.realisasi,
      diff: diffSummary,
      catatan: newSnapshot.catatan,
    };

    try {
      await onCommitImport(newSnapshot, historyEntry);
      if (importMode === 'gsheet' && enableLiveSheetSync && sheetUrl.trim() && onSaveSettings) {
        const normalizedSheetUrl = normalizeGoogleSheetsCsvUrl(sheetUrl);
        onSaveSettings({
          ...settings,
          storageMode: 'google_sheet_csv',
          remoteEndpointUrl: normalizedSheetUrl,
          lastSyncedAt: nowIso,
        });
      }
      setSuccessNotice(
        `Data kertas kerja "${sourceMeta.name}" (${parseResult.items.length} baris rekening) berhasil diterapkan sebagai snapshot aktif.`,
      );
      setSourceMeta(null);
      setParseResult(null);
      setDiffSummary(null);
      setCatatan('');
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'Gagal menyimpan pembaruan ke server.',
      );
    } finally {
      setIsSaving(false);
    }
  };

  if (user.role !== 'admin') {
    return (
      <div className="space-y-5 sm:space-y-6">
        <div className="bg-white rounded-xl border border-slate-200 p-5 sm:p-8 text-center max-w-2xl mx-auto">
          <div className="w-12 h-12 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center mx-auto">
            <Lock className="w-6 h-6" />
          </div>
          <h2 className="mt-4 text-lg font-bold text-slate-900">
            Akses Impor Terbatas untuk Admin Keuangan
          </h2>
          <p className="mt-2 text-sm text-slate-600 leading-relaxed">
            Anda masuk sebagai <strong>{user.roleLabel}</strong>. Hanya pengelola keuangan (Bendahara / Admin Keuangan) yang dapat mengunggah dan memperbarui kertas kerja spreadsheet ke sistem.
          </p>
          <div className="mt-6 flex justify-center">
            <button
              type="button"
              onClick={() => downloadExcelTemplate(currentSnapshot)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold border border-slate-200 text-slate-800 hover:bg-slate-50"
            >
              <Download className="w-4 h-4" />
              <span>Unduh Template Kertas Kerja (.xlsx)</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  const parsedTotals = parseResult
    ? summarizeGlobals(parseResult.items, phase)
    : null;
  const parsedPrograms = parseResult
    ? summarizePrograms(parseResult.items, phase)
    : [];

  const shareableSyncUrl = buildShareableSyncUrl(settings);

  const handleCopySyncLink = async () => {
    if (!shareableSyncUrl) return;
    try {
      await navigator.clipboard.writeText(shareableSyncUrl);
      setCopiedSyncLink(true);
      setTimeout(() => setCopiedSyncLink(false), 2500);
    } catch {
      // Abaikan error clipboard
    }
  };

  return (
    <div className="space-y-5 sm:space-y-6">
      <StorageNoticeBanner
        settings={settings}
        isSyncing={isSyncing}
        onSyncNow={onSyncNow}
      />

      {/* Info Kertas Kerja Aktif & Tombol Hapus jika Salah Input */}
      <section className="bg-white rounded-xl border border-slate-200 px-4 py-3.5 sm:px-5 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0">
          <div className="p-2 rounded-lg bg-slate-100 text-blue-900 shrink-0">
            <FileSpreadsheet className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide">
              Kertas Kerja Aktif Saat Ini
            </div>
            <div className="text-xs sm:text-sm font-bold text-slate-900 break-words mt-0.5">
              {currentSnapshot.sumberBerkas}
            </div>
            <div className="text-[11px] text-slate-500 mt-0.5">
              TA {currentSnapshot.tahunAnggaran} · {currentSnapshot.items.length} baris rekening belanja
            </div>
          </div>
        </div>

        {canDeleteCurrentSnapshot && onDeleteSnapshot && (
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {!confirmDeleteActive ? (
              <button
                type="button"
                onClick={() => setConfirmDeleteActive(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold border border-red-200 bg-red-50 text-red-700 hover:bg-red-100 transition-colors whitespace-nowrap"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Hapus Kertas Kerja Ini</span>
              </button>
            ) : (
              <div className="flex flex-wrap items-center gap-2 bg-red-50 border border-red-200 px-3 py-1.5 rounded-lg">
                <span className="text-xs font-medium text-red-800">
                  Hapus kertas kerja aktif ini?
                </span>
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={async () => {
                    const deletedName = currentSnapshot.sumberBerkas;
                    setActionError('');
                    setIsSaving(true);
                    try {
                      await onDeleteSnapshot(currentSnapshot.id);
                      setConfirmDeleteActive(false);
                      setSuccessNotice(
                        `Kertas kerja "${deletedName}" berhasil dihapus. Sistem otomatis kembali ke versi data sebelumnya.`,
                      );
                    } catch (err) {
                      setActionError(
                        err instanceof Error ? err.message : 'Gagal menghapus snapshot di server.',
                      );
                    } finally {
                      setIsSaving(false);
                    }
                  }}
                  className="px-2.5 py-1 rounded text-xs font-bold bg-red-700 text-white hover:bg-red-800 whitespace-nowrap disabled:opacity-50"
                >
                  Ya, Hapus
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDeleteActive(false)}
                  className="px-2.5 py-1 rounded text-xs font-semibold bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                >
                  Batal
                </button>
              </div>
            )}
          </div>
        )}
      </section>

      {actionError && (
        <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs sm:text-sm font-medium">
          {actionError}
        </div>
      )}

      {successNotice && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs sm:text-sm">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
            <div className="font-medium">{successNotice}</div>
          </div>
          {shareableSyncUrl && (
            <button
              type="button"
              onClick={() => {
                void handleCopySyncLink();
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-emerald-700 text-white hover:bg-emerald-800 whitespace-nowrap shrink-0 self-start sm:self-auto"
            >
              {copiedSyncLink ? (
                <>
                  <Check className="w-3.5 h-3.5" />
                  <span>Link Pimpinan Tersalin!</span>
                </>
              ) : (
                <>
                  <Share2 className="w-3.5 h-3.5" />
                  <span>Salin Link Sinkronisasi Pimpinan</span>
                </>
              )}
            </button>
          )}
        </div>
      )}

      {/* Langkah 1: Unduh Template & Konfigurasi Periode */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5">
        <section className="lg:col-span-5 bg-white rounded-xl border border-slate-200 p-4 sm:p-5 space-y-4 min-w-0">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              1. Siapkan Kertas Kerja Spreadsheet
            </h2>
            <p className="text-xs text-slate-500 mt-1 leading-relaxed">
              SIPANGGAR mendukung berkas <strong>.xlsx / .xls / .csv</strong> maupun tautan langsung dari <strong>Google Spreadsheet</strong>. Unduh template di bawah agar format kolom langsung sesuai saat menyalin data dari PDF ke Spreadsheet.
            </p>
          </div>

          <button
            type="button"
            onClick={() => downloadExcelTemplate(currentSnapshot)}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-xs font-semibold border border-blue-200 bg-blue-50 text-blue-900 hover:bg-blue-100 transition-colors"
          >
            <Download className="w-4 h-4" />
            <span>Unduh Template Kertas Kerja (.xlsx)</span>
          </button>

          <div className="pt-3 border-t border-slate-200 space-y-3">
            <div>
              <label htmlFor="imp-tahun" className="block text-xs font-semibold text-slate-700 mb-1">
                Tahun Anggaran
              </label>
              <input
                id="imp-tahun"
                type="number"
                value={tahunAnggaran}
                onChange={(e) => setTahunAnggaran(Number(e.target.value) || 2026)}
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300"
              />
            </div>

            <div>
              <label htmlFor="imp-catatan" className="block text-xs font-semibold text-slate-700 mb-1">
                Catatan Pembaruan
              </label>
              <textarea
                id="imp-catatan"
                rows={2}
                value={catatan}
                onChange={(e) => setCatatan(e.target.value)}
                placeholder="Contoh: Pembaruan SPJ s.d. akhir bulan berjalan..."
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300"
              />
            </div>
          </div>
        </section>

        {/* Langkah 2: Unggah File atau Ambil dari Google Spreadsheet */}
        <section className="lg:col-span-7 bg-white rounded-xl border border-slate-200 p-4 sm:p-5 flex flex-col justify-between min-w-0">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-base font-bold text-slate-900">
                2. Ambil Data Spreadsheet Terbaru
              </h2>
              <div className="inline-flex flex-wrap items-center p-1 bg-slate-100 rounded-lg border border-slate-200 max-w-full">
                <button
                  type="button"
                  onClick={() => setImportMode('file')}
                  className={`px-3 py-1 rounded-md text-xs font-semibold transition-colors ${
                    importMode === 'file'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Unggah File (.xlsx / .csv)
                </button>
                <button
                  type="button"
                  onClick={() => setImportMode('gsheet')}
                  className={`px-3 py-1 rounded-md text-xs font-semibold transition-colors ${
                    importMode === 'gsheet'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Link Google Spreadsheet
                </button>
              </div>
            </div>

            {importMode === 'file' ? (
              <>
                <p className="text-xs text-slate-500 mt-2">
                  Unggah berkas Excel (.xlsx / .xls) atau CSV hasil ekspor dari Google Spreadsheet untuk divalidasi otomatis.
                </p>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".xlsx,.xls,.csv"
                  onChange={(e) => handleFileSelected(e.target.files?.[0])}
                  className="hidden"
                />

                <div
                  onClick={() => fileInputRef.current?.click()}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault();
                    handleFileSelected(e.dataTransfer.files?.[0]);
                  }}
                  className="mt-4 border-2 border-dashed border-slate-300 hover:border-blue-500 hover:bg-blue-50/40 rounded-xl p-5 sm:p-8 text-center cursor-pointer transition-colors"
                >
                  <Upload className="w-8 h-8 text-blue-700 mx-auto" />
                  <p className="mt-3 text-sm font-semibold text-slate-900 break-words">
                    {sourceMeta
                      ? sourceMeta.name
                      : 'Klik untuk memilih berkas (.xlsx / .xls / .csv) atau seret ke area ini'}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    {sourceMeta
                      ? `Ukuran: ${formatUkuranFile(sourceMeta.bytes)} · Klik lagi untuk mengganti berkas`
                      : 'Mendukung Template SIPANGGAR, ekspor CSV Google Sheets, dan format hierarki LPJ'}
                  </p>
                </div>
              </>
            ) : (
              <div className="mt-3 space-y-3">
                <p className="text-xs text-slate-500 leading-relaxed">
                  Tempel tautan <strong>Google Spreadsheet</strong> yang telah dipublikasikan ke web dalam format CSV (<em>File → Bagikan → Publikasikan ke web → Nilai yang dipisahkan koma (.csv)</em>).
                </p>

                <div className="flex flex-col sm:flex-row gap-2">
                  <div className="relative flex-1">
                    <Link2 className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="url"
                      value={sheetUrl}
                      onChange={(e) => setSheetUrl(e.target.value)}
                      placeholder="https://docs.google.com/spreadsheets/d/e/.../pub?output=csv"
                      className="w-full pl-9 pr-3 py-2 text-xs font-mono rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-600"
                    />
                  </div>
                  <button
                    type="button"
                    disabled={isParsing || !sheetUrl.trim()}
                    onClick={handleFetchGoogleSheet}
                    className="px-4 py-2 rounded-lg text-xs font-semibold bg-[#0f2447] text-white hover:bg-blue-900 disabled:opacity-50 whitespace-nowrap"
                  >
                    {isParsing ? 'Mengambil...' : 'Ambil & Validasi Data'}
                  </button>
                </div>

                <label className="flex items-start gap-2.5 p-3 rounded-lg bg-blue-50/70 border border-blue-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={enableLiveSheetSync}
                    onChange={(e) => setEnableLiveSheetSync(e.target.checked)}
                    className="mt-0.5 rounded border-slate-300 text-blue-700 focus:ring-blue-600"
                  />
                  <span className="text-[11px] text-blue-950 leading-relaxed">
                    <strong>Aktifkan Sinkronisasi Lintas Perangkat:</strong> Simpan tautan ini sebagai sumber data utama sehingga setiap kali Anda mengubah angka di Google Sheets, perangkat Pimpinan otomatis ikut terbarui saat dibuka.
                  </span>
                </label>

                <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-[11px] text-slate-600 space-y-1">
                  <div className="font-semibold text-slate-800">
                    Cara menyiapkan Google Spreadsheet:
                  </div>
                  <div>1. Unduh template dari panel sebelah kiri lalu impor ke Google Sheets (atau susun kolom yang sama).</div>
                  <div>2. Di Google Sheets, buka <strong>File → Bagikan → Publikasikan ke web</strong>, pilih sheet data dan format <strong>CSV (.csv)</strong>.</div>
                  <div>3. Salin tautan yang muncul dan tempel di kolom atas untuk menarik data terbaru langsung ke SIPANGGAR.</div>
                </div>

                {shareableSyncUrl && (
                  <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-lg bg-slate-100 border border-slate-200 text-[11px]">
                    <span className="text-slate-700 font-medium">
                      Tautan sinkronisasi aktif siap dibagikan ke perangkat Pimpinan:
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        void handleCopySyncLink();
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md font-semibold bg-white border border-slate-300 text-slate-800 hover:bg-slate-50"
                    >
                      {copiedSyncLink ? (
                        <>
                          <Check className="w-3 h-3 text-emerald-700" />
                          <span>Tersalin!</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3 h-3" />
                          <span>Salin Link Pimpinan</span>
                        </>
                      )}
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          {isParsing && (
            <div className="mt-4 p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-700 font-medium">
              Sedang membaca dan memvalidasi data spreadsheet...
            </div>
          )}

          {parseResult && parseResult.errors.length > 0 && (
            <div className="mt-4 p-4 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="font-bold">Validasi Gagal:</div>
                <button
                  type="button"
                  onClick={handleClearDraft}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-semibold bg-white border border-red-200 text-red-700 hover:bg-red-100"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Hapus Berkas</span>
                </button>
              </div>
              {parseResult.errors.map((err, i) => (
                <div key={i}>• {err}</div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Langkah 3: Preview Hasil Parsing & Komparasi Diff */}
      {parseResult && parseResult.errors.length === 0 && diffSummary && parsedTotals && (
        <section className="bg-white rounded-xl border border-slate-200 p-4 sm:p-5 space-y-5">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-200 pb-4">
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-xs text-emerald-700 font-semibold">
                <FileSpreadsheet className="w-4 h-4 shrink-0" />
                <span className="break-words">
                  Terbaca dari sheet &ldquo;{parseResult.sheetName}&rdquo; ({parseResult.detectedFormat === 'tabular_sipanggar' ? 'Format Tabular SIPANGGAR' : 'Format Hierarki LPJ'})
                </span>
              </div>
              <h3 className="text-base font-bold text-slate-900 mt-1">
                Pratinjau &amp; Perbandingan Sebelum Penyimpanan
              </h3>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={handleClearDraft}
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-lg text-xs font-semibold border border-red-200 bg-red-50 text-red-700 hover:bg-red-100 transition-colors whitespace-nowrap"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Batalkan / Hapus Berkas</span>
              </button>

              <button
                type="button"
                onClick={handleCommit}
                className="inline-flex items-center justify-center gap-2 px-4 sm:px-5 py-2.5 rounded-lg text-xs font-bold bg-[#0f2447] text-white hover:bg-blue-900 transition-colors whitespace-nowrap"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>Terapkan &amp; Simpan Pembaruan Data</span>
              </button>
            </div>
          </div>

          {/* Ringkasan Angka Baru vs Selisih */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4">
            <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 min-w-0">
              <div className="text-xs text-slate-500">Baris Rekening Valid</div>
              <div className="text-base lg:text-lg font-extrabold font-mono tabular-nums text-slate-900 mt-1">
                {parseResult.items.length}
              </div>
              <div className="text-[11px] font-mono tabular-nums text-slate-500 mt-0.5">
                {parsedTotals.jumlahProgram} Prog · {parsedTotals.jumlahKegiatan} Keg · {parsedTotals.jumlahSubkegiatan} Subkeg
              </div>
            </div>
            <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 min-w-0">
              <div className="text-xs text-slate-500">Total Pagu Baru</div>
              <div className="text-base lg:text-lg font-extrabold font-mono tabular-nums text-slate-900 mt-1 whitespace-nowrap">
                {formatRupiah(parsedTotals.paguAktif)}
              </div>
              <div className="text-[11px] font-mono tabular-nums text-slate-500 mt-0.5">
                Selisih: {diffSummary.selisihPagu >= 0 ? '+' : ''}
                {formatRupiah(diffSummary.selisihPagu)}
              </div>
            </div>
            <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 min-w-0">
              <div className="text-xs text-slate-500">Total Realisasi Baru</div>
              <div className="text-base lg:text-lg font-extrabold font-mono tabular-nums text-emerald-700 mt-1 whitespace-nowrap">
                {formatRupiah(parsedTotals.realisasi)}
              </div>
              <div className="text-[11px] font-mono tabular-nums text-slate-500 mt-0.5">
                Selisih: {diffSummary.selisihRealisasi >= 0 ? '+' : ''}
                {formatRupiah(diffSummary.selisihRealisasi)}
              </div>
            </div>
            <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 min-w-0">
              <div className="text-xs text-slate-500">Perubahan Baris</div>
              <div className="text-xs font-semibold text-slate-800 mt-1.5 space-y-0.5">
                <div>Baru: {diffSummary.itemBaru} · Berubah: {diffSummary.itemBerubah}</div>
                <div>Tetap: {diffSummary.itemTidakBerubah} · Hilang: {diffSummary.itemHilang}</div>
              </div>
            </div>
          </div>

          {parsedPrograms.length > 0 && (
            <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3.5 space-y-2">
              <div className="text-xs font-bold text-slate-800">
                Program Terdeteksi ({parsedPrograms.length} Program):
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                {parsedPrograms.map((prog) => (
                  <div
                    key={prog.kode}
                    className="flex items-start justify-between gap-2 bg-white border border-slate-200 rounded-md px-3 py-2 text-xs min-w-0"
                  >
                    <div className="min-w-0">
                      <div className="font-mono font-bold text-blue-900">
                        {prog.kode || '(Tanpa Kode)'}
                      </div>
                      <div className="font-semibold text-slate-800 truncate" title={prog.nama}>
                        {prog.nama}
                      </div>
                    </div>
                    <div className="text-right shrink-0 font-mono tabular-nums">
                      <div className="font-bold text-slate-900">{formatRupiah(prog.paguAktif)}</div>
                      <div className="text-[11px] text-slate-500">{prog.jumlahRekening} rekening</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {parseResult.warnings.length > 0 && (
            <div className="p-3.5 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900 space-y-1">
              <div className="flex items-center gap-1.5 font-bold">
                <AlertTriangle className="w-4 h-4 text-amber-700" />
                <span>Peringatan Validasi ({parseResult.warnings.length}):</span>
              </div>
              {parseResult.warnings.slice(0, 6).map((w, idx) => (
                <div key={idx}>• {w}</div>
              ))}
            </div>
          )}

          {/* Tabel Contoh 10 Baris Pertama */}
          <div className="overflow-x-auto border border-slate-200 rounded-lg">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                  <th className="py-2 px-3">Subkegiatan</th>
                  <th className="py-2 px-3">Kode Rekening</th>
                  <th className="py-2 px-3">Uraian</th>
                  <th className="py-2 px-3">Sumber</th>
                  <th className="py-2 px-3 text-right">Perubahan</th>
                  <th className="py-2 px-3 text-right">Realisasi SPJ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {parseResult.items.slice(0, 10).map((item) => (
                  <tr key={item.id}>
                    <td className="py-2 px-3 max-w-[220px] truncate">{item.subKegiatanNama}</td>
                    <td className="py-2 px-3 font-mono">{item.rekeningKode}</td>
                    <td className="py-2 px-3 font-medium">{item.uraian}</td>
                    <td className="py-2 px-3">{item.sumberDana}</td>
                    <td className="py-2 px-3 text-right font-mono tabular-nums">
                      {formatRupiah(item.anggaranPerubahan)}
                    </td>
                    <td className="py-2 px-3 text-right font-mono tabular-nums text-emerald-700 font-semibold">
                      {formatRupiah(item.realisasiSpj)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}

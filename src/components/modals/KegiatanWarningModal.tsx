import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import {
  BudgetPhase,
  KegiatanWarningSummary,
  NavPageId,
  ProgramSummary,
} from '../../types/budget';
import { formatPersen, formatRupiah, getPhaseLabel } from '../../utils/formatters';
import { StatusBadge } from '../ui/StatusBadge';

interface KegiatanWarningModalProps {
  open: boolean;
  onClose: () => void;
  summary: KegiatanWarningSummary;
  programs: ProgramSummary[];
  phase: BudgetPhase;
  tahunAnggaran: number;
  onInspectKegiatan: (kegiatanKode: string) => void;
  onNavigate: (page: NavPageId) => void;
}

export function KegiatanWarningModal({
  open,
  onClose,
  summary,
  programs,
  phase,
  tahunAnggaran,
  onInspectKegiatan,
  onNavigate,
}: KegiatanWarningModalProps) {
  const [search, setSearch] = useState('');
  const [progFilter, setProgFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'belum' | 'rendah'>('ALL');
  const [sortBy, setSortBy] = useState<'persen_asc' | 'kekurangan_desc' | 'pagu_desc'>(
    'persen_asc',
  );

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  const filteredWarnings = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = summary.warnings.filter((w) => {
      if (progFilter !== 'ALL' && w.programKode !== progFilter) return false;
      if (statusFilter !== 'ALL' && w.status !== statusFilter) return false;
      if (
        q &&
        !w.nama.toLowerCase().includes(q) &&
        !w.kode.toLowerCase().includes(q) &&
        !w.programNama.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'kekurangan_desc') {
        return b.kekuranganTargetNominal - a.kekuranganTargetNominal;
      }
      if (sortBy === 'pagu_desc') {
        return b.paguAktif - a.paguAktif;
      }
      return a.persentase - b.persentase;
    });
  }, [summary.warnings, progFilter, statusFilter, search, sortBy]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-2.5 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="kegiatan-warning-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-6xl max-h-[92vh] sm:max-h-[90vh] flex flex-col bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden">
        {/* Modal Header */}
        <div className="flex items-start justify-between gap-3 px-4 sm:px-6 py-3.5 sm:py-4 border-b border-slate-200 bg-slate-50">
          <div className="flex items-start gap-3 min-w-0">
            <div
              className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border ${
                summary.totalPeringatan > 0
                  ? 'bg-amber-50 border-amber-200 text-amber-700'
                  : 'bg-emerald-50 border-emerald-200 text-emerald-700'
              }`}
            >
              {summary.totalPeringatan > 0 ? (
                <AlertTriangle className="w-5 h-5" />
              ) : (
                <CheckCircle2 className="w-5 h-5" />
              )}
            </div>
            <div className="min-w-0">
              <h2
                id="kegiatan-warning-modal-title"
                className="text-base sm:text-lg font-extrabold text-slate-900 leading-snug"
              >
                Peringatan Sistem — Realisasi Kegiatan Terhadap Target ({summary.targetPersen}%)
              </h2>
              <p className="text-xs text-slate-600 mt-0.5">
                {getPhaseLabel(phase)} · Tahun Anggaran {tahunAnggaran} ·{' '}
                {summary.totalPeringatan > 0
                  ? `${summary.totalPeringatan} dari ${summary.totalKegiatanAktif} kegiatan aktif belum mencapai target serapan ${summary.targetPersen}%`
                  : `Seluruh ${summary.totalKegiatanAktif} kegiatan aktif telah memenuhi target serapan`}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-200/70 transition-colors shrink-0"
            aria-label="Tutup jendela peringatan kegiatan"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Summary KPI Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-200 border-b border-slate-200 bg-white">
          <div className="px-4 sm:px-6 py-3 sm:py-3.5 min-w-0">
            <div className="text-xs font-medium text-slate-500">
              Total Kegiatan Perlu Perhatian
            </div>
            <div className="mt-1 text-lg sm:text-xl font-extrabold font-mono tabular-nums text-slate-900">
              {summary.totalPeringatan}{' '}
              <span className="text-xs font-semibold text-slate-500">
                / {summary.totalKegiatanAktif} Kegiatan
              </span>
            </div>
          </div>

          <div className="px-4 sm:px-6 py-3 sm:py-3.5 min-w-0">
            <div className="text-xs font-medium text-red-700 flex items-center gap-1.5">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
              <span>Belum Terealisasi (0%)</span>
            </div>
            <div className="mt-1 text-lg sm:text-xl font-extrabold font-mono tabular-nums text-red-700">
              {summary.belumCount} Kegiatan
            </div>
          </div>

          <div className="px-4 sm:px-6 py-3 sm:py-3.5 min-w-0">
            <div className="text-xs font-medium text-amber-800 flex items-center gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
              <span>Di Bawah Target (&lt;{summary.targetPersen}%)</span>
            </div>
            <div className="mt-1 text-lg sm:text-xl font-extrabold font-mono tabular-nums text-amber-700">
              {summary.rendahCount} Kegiatan
            </div>
          </div>

          <div className="px-4 sm:px-6 py-3 sm:py-3.5 min-w-0">
            <div className="text-xs font-medium text-slate-500">
              Total Kekurangan ke Target ({summary.targetPersen}%)
            </div>
            <div className="mt-1 text-base sm:text-lg lg:text-xl font-extrabold font-mono tabular-nums text-slate-900 whitespace-nowrap">
              {formatRupiah(summary.totalKekuranganTargetNominal)}
            </div>
          </div>
        </div>

        {/* Filter Bar */}
        {summary.totalPeringatan > 0 && (
          <div className="px-4 sm:px-6 py-3 sm:py-3.5 border-b border-slate-200 bg-slate-50/70 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex flex-wrap items-center p-1 bg-slate-200/70 rounded-lg">
                <button
                  type="button"
                  onClick={() => setStatusFilter('ALL')}
                  className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                    statusFilter === 'ALL'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Semua ({summary.totalPeringatan})
                </button>
                <button
                  type="button"
                  onClick={() => setStatusFilter('belum')}
                  className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                    statusFilter === 'belum'
                      ? 'bg-white text-red-700 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Belum 0% ({summary.belumCount})
                </button>
                <button
                  type="button"
                  onClick={() => setStatusFilter('rendah')}
                  className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                    statusFilter === 'rendah'
                      ? 'bg-white text-amber-800 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Rendah ({summary.rendahCount})
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 w-full lg:w-auto lg:flex-1 justify-start lg:justify-end">
              <div className="relative w-full sm:w-auto sm:flex-1 sm:max-w-xs">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Cari kode atau nama kegiatan..."
                  className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>

              <select
                aria-label="Filter program pada peringatan kegiatan"
                value={progFilter}
                onChange={(e) => setProgFilter(e.target.value)}
                className="w-full sm:w-auto px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 bg-white text-slate-800 sm:max-w-[210px] truncate"
              >
                <option value="ALL">Semua Program</option>
                {programs.map((p) => (
                  <option key={p.kode} value={p.kode}>
                    {p.kode} — {p.nama}
                  </option>
                ))}
              </select>

              <select
                aria-label="Urutkan peringatan kegiatan"
                value={sortBy}
                onChange={(e) =>
                  setSortBy(
                    e.target.value as 'persen_asc' | 'kekurangan_desc' | 'pagu_desc',
                  )
                }
                className="w-full sm:w-auto px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 bg-white text-slate-800"
              >
                <option value="persen_asc">Serapan Terendah</option>
                <option value="kekurangan_desc">Kekurangan Target Terbesar</option>
                <option value="pagu_desc">Pagu Terbesar</option>
              </select>
            </div>
          </div>
        )}

        {/* Table Content */}
        <div className="flex-1 overflow-auto p-4 sm:p-6">
          {summary.totalPeringatan === 0 ? (
            <div className="py-12 text-center">
              <CheckCircle2 className="w-10 h-10 text-emerald-600 mx-auto mb-3" />
              <h3 className="text-base font-bold text-slate-900">
                Tidak Ada Peringatan Serapan Kegiatan
              </h3>
              <p className="text-xs text-slate-600 mt-1 max-w-md mx-auto">
                Seluruh {summary.totalKegiatanAktif} kegiatan aktif pada {getPhaseLabel(phase)} telah mencapai atau melampaui target minimal {summary.targetPersen}%.
              </p>
            </div>
          ) : filteredWarnings.length === 0 ? (
            <div className="py-12 text-center text-xs text-slate-500">
              Tidak ada kegiatan peringatan yang cocok dengan filter pencarian saat ini.
            </div>
          ) : (
            <div className="border border-slate-200 rounded-xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                      <th className="py-3 px-3 text-center w-10">No</th>
                      <th className="py-3 px-3">Kegiatan &amp; Program</th>
                      <th className="py-3 px-3 text-right whitespace-nowrap">Pagu Aktif</th>
                      <th className="py-3 px-3 text-right whitespace-nowrap">Realisasi SPJ</th>
                      <th className="py-3 px-3 min-w-[170px]">Capaian vs Target ({summary.targetPersen}%)</th>
                      <th className="py-3 px-3 text-right whitespace-nowrap">Kekurangan Target</th>
                      <th className="py-3 px-3 whitespace-nowrap">Status</th>
                      <th className="py-3 px-3 text-right whitespace-nowrap">Tindak Lanjut</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredWarnings.map((item, idx) => (
                      <tr key={item.kode} className="hover:bg-slate-50/80 transition-colors">
                        <td className="py-3 px-3 text-center font-mono tabular-nums text-slate-500">
                          {idx + 1}
                        </td>
                        <td className="py-3 px-3 max-w-[290px]">
                          <div className="font-mono text-[11px] font-semibold text-blue-900">
                            {item.kode}
                          </div>
                          <div className="font-bold text-slate-900 leading-snug">
                            {item.nama}
                          </div>
                          <div className="text-[11px] text-slate-500 mt-0.5 truncate" title={item.programNama}>
                            {item.programNama} · {item.subkegiatanBermasalah}/{item.jumlahSubkegiatan} subkegiatan di bawah target
                          </div>
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-900 whitespace-nowrap">
                          {formatRupiah(item.paguAktif)}
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums font-semibold text-emerald-700 whitespace-nowrap">
                          {formatRupiah(item.realisasi)}
                        </td>
                        <td className="py-3 px-3">
                          <div className="flex items-center justify-between gap-2 font-mono tabular-nums text-[11px] mb-1">
                            <span
                              className={`font-bold ${
                                item.status === 'belum' ? 'text-red-700' : 'text-amber-800'
                              }`}
                            >
                              {formatPersen(item.persentase, 1)}
                            </span>
                            <span className="text-slate-500">
                              -{formatPersen(item.selisihPersenTarget, 1)} dari target
                            </span>
                          </div>
                          <div className="relative w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                            <div
                              className={`h-full rounded-full ${
                                item.status === 'belum' ? 'bg-red-500' : 'bg-amber-500'
                              }`}
                              style={{
                                width: `${Math.min(100, Math.max(2, item.persentase))}%`,
                              }}
                            />
                            <div
                              className="absolute top-0 bottom-0 w-0.5 bg-slate-800/75"
                              style={{ left: `${Math.min(99, item.targetPersen)}%` }}
                              title={`Batas Target ${item.targetPersen}%`}
                            />
                          </div>
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums font-semibold text-red-700 whitespace-nowrap">
                          {formatRupiah(item.kekuranganTargetNominal)}
                        </td>
                        <td className="py-3 px-3 whitespace-nowrap">
                          <StatusBadge status={item.status} />
                        </td>
                        <td className="py-3 px-3 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => {
                              onClose();
                              onInspectKegiatan(item.kode);
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-blue-800 bg-blue-50 border border-blue-200 hover:bg-blue-100 transition-colors"
                          >
                            <span>Subkegiatan</span>
                            <ArrowRight className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 sm:px-6 py-3 sm:py-3.5 border-t border-slate-200 bg-slate-50">
          <button
            type="button"
            onClick={() => {
              onClose();
              onNavigate('pengaturan');
            }}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 hover:text-blue-800 transition-colors"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>Atur Ambang Target ({summary.targetPersen}%)</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg text-xs font-semibold bg-slate-900 text-white hover:bg-slate-800 transition-colors"
          >
            Tutup
          </button>
        </div>
      </div>
    </div>
  );
}

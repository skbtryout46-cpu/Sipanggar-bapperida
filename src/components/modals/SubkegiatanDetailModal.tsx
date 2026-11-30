import { X } from 'lucide-react';
import { BudgetPhase, SubkegiatanSummary } from '../../types/budget';
import { getPaguByPhase, calculatePersentase } from '../../utils/budgetAnalytics';
import {
  formatPersen,
  formatRupiah,
  getPhaseLabel,
} from '../../utils/formatters';
import { StatusBadge } from '../ui/StatusBadge';

interface SubkegiatanDetailModalProps {
  subkegiatan: SubkegiatanSummary | null;
  phase: BudgetPhase;
  onClose: () => void;
}

export function SubkegiatanDetailModal({
  subkegiatan,
  phase,
  onClose,
}: SubkegiatanDetailModalProps) {
  if (!subkegiatan) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-2.5 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="subkegiatan-modal-title"
    >
      <div className="w-full max-w-5xl max-h-[92vh] sm:max-h-[90vh] flex flex-col bg-white rounded-xl border border-slate-200 shadow-xl overflow-hidden">
        <div className="flex items-start justify-between gap-3 px-4 sm:px-6 py-3.5 sm:py-4 border-b border-slate-200 bg-slate-50">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 mb-1">
              <span className="font-mono font-semibold text-blue-800">
                {subkegiatan.kode}
              </span>
              <span aria-hidden="true">·</span>
              <span className="truncate">{subkegiatan.programNama}</span>
            </div>
            <h2
              id="subkegiatan-modal-title"
              className="text-lg font-bold text-slate-900 leading-snug"
            >
              {subkegiatan.nama}
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">
              Kegiatan: {subkegiatan.kegiatanNama}
            </p>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <StatusBadge status={subkegiatan.status} />
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-200/70 transition-colors"
              aria-label="Tutup rincian subkegiatan"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 px-4 sm:px-6 py-3.5 sm:py-4 border-b border-slate-200 bg-white">
          <div className="min-w-0">
            <p className="text-xs text-slate-500">
              Pagu ({getPhaseLabel(phase)})
            </p>
            <p className="text-sm sm:text-base font-bold font-mono tabular-nums text-slate-900 mt-0.5 whitespace-nowrap">
              {formatRupiah(subkegiatan.paguAktif)}
            </p>
          </div>
          <div className="min-w-0">
            <p className="text-xs text-slate-500">Realisasi SPJ</p>
            <p className="text-sm sm:text-base font-bold font-mono tabular-nums text-emerald-700 mt-0.5 whitespace-nowrap">
              {formatRupiah(subkegiatan.realisasi)}
            </p>
          </div>
          <div className="min-w-0">
            <p className="text-xs text-slate-500">Sisa Anggaran</p>
            <p className="text-sm sm:text-base font-bold font-mono tabular-nums text-amber-700 mt-0.5 whitespace-nowrap">
              {formatRupiah(subkegiatan.sisa)}
            </p>
          </div>
          <div className="min-w-0">
            <p className="text-xs text-slate-500">Persentase Realisasi</p>
            <p className="text-sm sm:text-base font-bold font-mono tabular-nums text-blue-800 mt-0.5 whitespace-nowrap">
              {formatPersen(subkegiatan.persentase)}
            </p>
          </div>
        </div>

        <div className="flex-1 overflow-auto px-4 sm:px-6 py-4">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <h3 className="text-sm font-semibold text-slate-900">
              Rincian Anggaran &amp; Realisasi per Kode Rekening ({subkegiatan.rekeningItems.length} item)
            </h3>
            <span className="text-xs text-slate-500">
              Pagu Induk: <strong className="font-mono tabular-nums">{formatRupiah(subkegiatan.anggaranInduk)}</strong>
            </span>
          </div>

          <div className="border border-slate-200 rounded-lg overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                    <th className="py-2.5 px-3 whitespace-nowrap">Kode Rekening</th>
                    <th className="py-2.5 px-3">Uraian Belanja</th>
                    <th className="py-2.5 px-3 whitespace-nowrap">Sumber Dana</th>
                    <th className="py-2.5 px-3 text-right whitespace-nowrap">Induk</th>
                    <th className="py-2.5 px-3 text-right whitespace-nowrap">Pergeseran II</th>
                    <th className="py-2.5 px-3 text-right whitespace-nowrap">Perubahan</th>
                    <th className="py-2.5 px-3 text-right whitespace-nowrap">Realisasi SPJ</th>
                    <th className="py-2.5 px-3 text-right whitespace-nowrap">Sisa ({getPhaseLabel(phase).replace('Anggaran ', '')})</th>
                    <th className="py-2.5 px-3 text-right whitespace-nowrap">%</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {subkegiatan.rekeningItems.map((item) => {
                    const pagu = getPaguByPhase(item, phase);
                    const sisa = pagu - item.realisasiSpj;
                    const pct = calculatePersentase(item.realisasiSpj, pagu);
                    return (
                      <tr key={item.id} className="hover:bg-slate-50/80 transition-colors">
                        <td className="py-2.5 px-3 font-mono text-slate-700 whitespace-nowrap">
                          {item.rekeningKode}
                        </td>
                        <td className="py-2.5 px-3 text-slate-900 font-medium min-w-[200px]">
                          {item.uraian}
                        </td>
                        <td className="py-2.5 px-3 text-slate-600 whitespace-nowrap">
                          {item.sumberDana}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-600 whitespace-nowrap">
                          {formatRupiah(item.anggaranInduk)}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-600 whitespace-nowrap">
                          {formatRupiah(item.anggaranPergeseran2)}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-800 font-medium whitespace-nowrap">
                          {formatRupiah(item.anggaranPerubahan)}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums text-emerald-700 font-semibold whitespace-nowrap">
                          {formatRupiah(item.realisasiSpj)}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums text-amber-700 whitespace-nowrap">
                          {formatRupiah(sisa)}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-800 whitespace-nowrap">
                          {formatPersen(pct, 1)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-end px-4 sm:px-6 py-3 border-t border-slate-200 bg-slate-50">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg text-xs font-semibold bg-slate-900 text-white hover:bg-slate-800 transition-colors"
          >
            Tutup Rincian
          </button>
        </div>
      </div>
    </div>
  );
}

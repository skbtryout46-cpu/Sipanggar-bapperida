import { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { KegiatanWarningSummary } from '../../types/budget';
import { formatPersen, formatRupiah } from '../../utils/formatters';
import { StatusBadge } from './StatusBadge';

interface KegiatanWarningBannerProps {
  summary: KegiatanWarningSummary;
  onOpenAllWarnings: () => void;
  onInspectKegiatan: (kegiatanKode: string) => void;
}

export function KegiatanWarningBanner({
  summary,
  onOpenAllWarnings,
  onInspectKegiatan,
}: KegiatanWarningBannerProps) {
  const [expanded, setExpanded] = useState(true);

  if (summary.totalKegiatanAktif === 0) {
    return null;
  }

  if (summary.totalPeringatan === 0) {
    return (
      <section
        aria-label="Status Target Serapan Kegiatan"
        className="rounded-2xl border border-emerald-200 bg-emerald-50/70 px-5 py-3.5 flex flex-wrap items-center justify-between gap-3"
      >
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-emerald-950">
              Seluruh Kegiatan Memenuhi Target Penyerapan (≥{summary.targetPersen}%)
            </h2>
            <p className="text-xs text-emerald-800 mt-0.5">
              {summary.totalSesuaiTarget} dari {summary.totalKegiatanAktif} kegiatan aktif telah mencapai ambang realisasi baik yang ditetapkan sistem.
            </p>
          </div>
        </div>
      </section>
    );
  }

  const hasCriticalZero = summary.belumCount > 0;
  const topWarnings = summary.warnings.slice(0, 3);

  return (
    <section
      aria-label="Peringatan Sistem Serapan Kegiatan"
      className={`rounded-2xl border overflow-hidden ${
        hasCriticalZero
          ? 'border-red-200 bg-rose-50/75'
          : 'border-amber-300 bg-amber-50/75'
      }`}
    >
      {/* Top Alert Header */}
      <div className="px-4 py-3.5 sm:px-5 sm:py-4 flex flex-wrap items-start justify-between gap-3 sm:gap-4">
        <div className="flex items-start gap-3.5 min-w-0 flex-1">
          <div
            className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
              hasCriticalZero
                ? 'bg-red-100 text-red-700'
                : 'bg-amber-100 text-amber-800'
            }`}
          >
            <AlertTriangle className="w-5 h-5" />
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2
                className={`text-sm sm:text-base font-extrabold leading-snug ${
                  hasCriticalZero ? 'text-red-950' : 'text-amber-950'
                }`}
              >
                Peringatan Sistem: {summary.totalPeringatan} Kegiatan Belum Terserap Sesuai Target ({summary.targetPersen}%)
              </h2>
            </div>

            <div
              className={`mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs ${
                hasCriticalZero ? 'text-red-900' : 'text-amber-900'
              }`}
            >
              {summary.belumCount > 0 && (
                <>
                  <span className="font-semibold">
                    {summary.belumCount} kegiatan belum terealisasi (0%)
                  </span>
                  <span aria-hidden="true">·</span>
                </>
              )}
              <span>
                <strong className="font-semibold">{summary.rendahCount}</strong> kegiatan realisasi rendah (&lt;{summary.targetPersen}%)
              </span>
              <span aria-hidden="true">·</span>
              <span>
                Kekurangan serapan ke target:{' '}
                <strong className="font-mono tabular-nums font-bold">
                  {formatRupiah(summary.totalKekuranganTargetNominal)}
                </strong>
              </span>
              <span aria-hidden="true">·</span>
              <span>
                {summary.totalSesuaiTarget} dari {summary.totalKegiatanAktif} kegiatan sudah sesuai target
              </span>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto shrink-0">
          <button
            type="button"
            onClick={() => setExpanded((prev) => !prev)}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold border bg-white transition-colors whitespace-nowrap ${
              hasCriticalZero
                ? 'border-red-200 text-red-800 hover:bg-red-50'
                : 'border-amber-300 text-amber-900 hover:bg-amber-50'
            }`}
          >
            <span>{expanded ? 'Sembunyikan Daftar' : 'Lihat Ringkasan'}</span>
            {expanded ? (
              <ChevronUp className="w-3.5 h-3.5" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5" />
            )}
          </button>

          <button
            type="button"
            onClick={onOpenAllWarnings}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold text-white transition-colors whitespace-nowrap ${
              hasCriticalZero
                ? 'bg-red-700 hover:bg-red-800'
                : 'bg-amber-700 hover:bg-amber-800'
            }`}
          >
            <span>Tinjau Semua ({summary.totalPeringatan})</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Expandable Top Priority Kegiatan List */}
      {expanded && (
        <div className="border-t border-slate-200/80 bg-white">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                  <th className="py-2.5 px-4">Prioritas Kegiatan Di Bawah Target</th>
                  <th className="py-2.5 px-3 text-right whitespace-nowrap">Pagu Aktif</th>
                  <th className="py-2.5 px-3 text-right whitespace-nowrap">Realisasi</th>
                  <th className="py-2.5 px-3 text-right whitespace-nowrap">Capaian / Target</th>
                  <th className="py-2.5 px-3 text-right whitespace-nowrap">Kurang ke Target</th>
                  <th className="py-2.5 px-3 whitespace-nowrap">Status</th>
                  <th className="py-2.5 px-4 text-right whitespace-nowrap">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {topWarnings.map((item) => (
                  <tr key={item.kode} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-2.5 px-4 max-w-[340px]">
                      <div className="font-semibold text-slate-900 truncate" title={item.nama}>
                        <span className="font-mono text-blue-900 mr-1.5">{item.kode}</span>
                        {item.nama}
                      </div>
                      <div className="text-[11px] text-slate-500 truncate" title={item.programNama}>
                        {item.programNama} · {item.subkegiatanBermasalah} dari {item.jumlahSubkegiatan} subkegiatan di bawah target
                      </div>
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-800 whitespace-nowrap">
                      {formatRupiah(item.paguAktif)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold text-emerald-700 whitespace-nowrap">
                      {formatRupiah(item.realisasi)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                      <span
                        className={`font-bold ${
                          item.status === 'belum' ? 'text-red-700' : 'text-amber-800'
                        }`}
                      >
                        {formatPersen(item.persentase, 1)}
                      </span>
                      <span className="text-slate-400"> / {item.targetPersen}%</span>
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold text-red-700 whitespace-nowrap">
                      {formatRupiah(item.kekuranganTargetNominal)}
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      <StatusBadge status={item.status} compact />
                    </td>
                    <td className="py-2.5 px-4 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onInspectKegiatan(item.kode)}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#1971f5] hover:text-blue-800 whitespace-nowrap"
                      >
                        <span>Periksa</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {summary.totalPeringatan > 3 && (
            <div className="px-4 py-2.5 bg-slate-50 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
              <span>
                Menampilkan 3 prioritas teratas dari {summary.totalPeringatan} kegiatan yang belum memenuhi target {summary.targetPersen}%.
              </span>
              <button
                type="button"
                onClick={onOpenAllWarnings}
                className="font-bold text-[#1971f5] hover:text-blue-800 whitespace-nowrap"
              >
                Lihat seluruh {summary.totalPeringatan} kegiatan
              </button>
            </div>
          )}
        </div>
      )}
    </section>
  );
}

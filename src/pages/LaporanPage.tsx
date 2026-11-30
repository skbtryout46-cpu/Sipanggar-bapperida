import { useMemo } from 'react';
import { FileSpreadsheet, FileText, Printer } from 'lucide-react';
import { AppSettings, BudgetPhase, BudgetSnapshot } from '../types/budget';
import {
  getStatusLabel,
  summarizeGlobals,
  summarizePrograms,
  summarizeSubkegiatan,
} from '../utils/budgetAnalytics';
import { exportLaporanExcel } from '../utils/excelParser';
import { exportLaporanPdf } from '../utils/pdfExporter';
import {
  formatPersen,
  formatRupiah,
  formatTanggal,
  getPhaseLabel,
} from '../utils/formatters';

interface LaporanPageProps {
  snapshot: BudgetSnapshot;
  phase: BudgetPhase;
  settings: AppSettings;
}

export function LaporanPage({ snapshot, phase, settings }: LaporanPageProps) {
  const globals = useMemo(
    () => summarizeGlobals(snapshot.items, phase),
    [snapshot.items, phase],
  );
  const programs = useMemo(
    () => summarizePrograms(snapshot.items, phase),
    [snapshot.items, phase],
  );
  const subkegiatans = useMemo(
    () => summarizeSubkegiatan(snapshot.items, phase, settings.ambangRealisasiBaik),
    [snapshot.items, phase, settings.ambangRealisasiBaik],
  );

  return (
    <div className="space-y-5 sm:space-y-6">
      {/* Toolbar Ekspor (Disembunyikan saat cetak) */}
      <section className="bg-white rounded-xl border border-slate-200 p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 no-print">
        <div className="min-w-0">
          <h2 className="text-base font-bold text-slate-900">
            Laporan Pemantauan Anggaran &amp; Realisasi Keuangan
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Siap diekspor ke format Microsoft Excel (.xlsx), PDF resmi bertanda tangan, atau dicetak langsung.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 w-full lg:w-auto shrink-0">
          <button
            type="button"
            onClick={() => exportLaporanExcel(snapshot, phase, settings)}
            className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 px-3.5 sm:px-4 py-2 rounded-lg text-xs font-semibold bg-emerald-700 text-white hover:bg-emerald-800 transition-colors whitespace-nowrap"
          >
            <FileSpreadsheet className="w-4 h-4" />
            <span>Ekspor Excel (.xlsx)</span>
          </button>

          <button
            type="button"
            onClick={() => exportLaporanPdf(snapshot, phase, settings)}
            className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 px-3.5 sm:px-4 py-2 rounded-lg text-xs font-semibold bg-[#0f2447] text-white hover:bg-blue-900 transition-colors whitespace-nowrap"
          >
            <FileText className="w-4 h-4" />
            <span>Ekspor PDF Resmi</span>
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 px-3.5 sm:px-4 py-2 rounded-lg text-xs font-semibold border border-slate-200 bg-white text-slate-800 hover:bg-slate-50 transition-colors whitespace-nowrap"
          >
            <Printer className="w-4 h-4" />
            <span>Cetak Langsung</span>
          </button>
        </div>
      </section>

      {/* Pratinjau Dokumen Laporan Resmi */}
      <article className="bg-white rounded-xl border border-slate-200 p-4 sm:p-6 lg:p-8 space-y-5 sm:space-y-6">
        {/* Kop Surat Resmi */}
        <header className="text-center border-b-2 border-slate-900 pb-4">
          <div className="text-xs font-bold tracking-wider text-slate-600">
            PEMERINTAH KABUPATEN NAGEKEO
          </div>
          <h2 className="text-base sm:text-lg font-extrabold text-slate-900 mt-0.5">
            {settings.namaInstansi.toUpperCase()}
          </h2>
          <p className="text-xs text-slate-600 mt-1">
            Laporan Pemantauan Anggaran dan Realisasi Keuangan (SIPANGGAR) · TA {snapshot.tahunAnggaran} · Fase {getPhaseLabel(phase)}
          </p>
        </header>

        {/* Ringkasan 4 Angka Utama */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 border border-slate-200 rounded-lg p-3.5 sm:p-4 bg-slate-50/70">
          <div className="min-w-0">
            <div className="text-[11px] text-slate-500">Total Pagu Aktif</div>
            <div className="text-sm sm:text-[15px] font-extrabold font-mono tabular-nums text-slate-900 mt-0.5 whitespace-nowrap">
              {formatRupiah(globals.paguAktif)}
            </div>
          </div>
          <div className="min-w-0">
            <div className="text-[11px] text-slate-500">Total Realisasi SPJ</div>
            <div className="text-sm sm:text-[15px] font-extrabold font-mono tabular-nums text-emerald-700 mt-0.5 whitespace-nowrap">
              {formatRupiah(globals.realisasi)}
            </div>
          </div>
          <div className="min-w-0">
            <div className="text-[11px] text-slate-500">Sisa Anggaran</div>
            <div className="text-sm sm:text-[15px] font-extrabold font-mono tabular-nums text-amber-700 mt-0.5 whitespace-nowrap">
              {formatRupiah(globals.sisa)}
            </div>
          </div>
          <div className="min-w-0">
            <div className="text-[11px] text-slate-500">Persentase Serapan</div>
            <div className="text-sm sm:text-[15px] font-extrabold font-mono tabular-nums text-blue-900 mt-0.5 whitespace-nowrap">
              {formatPersen(globals.persentase)}
            </div>
          </div>
        </div>

        {/* Bagian A: Rekapitulasi Program */}
        <div>
          <h3 className="text-sm font-bold text-slate-900 mb-2.5">
            A. Rekapitulasi Anggaran dan Realisasi per Program
          </h3>
          <div className="overflow-x-auto border border-slate-200 rounded-lg">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 font-semibold text-slate-700">
                  <th className="py-2 px-3">Kode</th>
                  <th className="py-2 px-3">Nama Program</th>
                  <th className="py-2 px-3 text-right">Pagu Aktif</th>
                  <th className="py-2 px-3 text-right">Realisasi SPJ</th>
                  <th className="py-2 px-3 text-right">Sisa Anggaran</th>
                  <th className="py-2 px-3 text-right">%</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {programs.map((p) => (
                  <tr key={p.kode}>
                    <td className="py-2 px-3 font-mono font-semibold">{p.kode}</td>
                    <td className="py-2 px-3 font-medium">{p.nama}</td>
                    <td className="py-2 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                      {formatRupiah(p.paguAktif)}
                    </td>
                    <td className="py-2 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                      {formatRupiah(p.realisasi)}
                    </td>
                    <td className="py-2 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                      {formatRupiah(p.sisa)}
                    </td>
                    <td className="py-2 px-3 text-right font-mono tabular-nums font-bold">
                      {formatPersen(p.persentase)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Bagian B: Monitoring Subkegiatan */}
        <div>
          <h3 className="text-sm font-bold text-slate-900 mb-2.5">
            B. Daftar Monitoring Subkegiatan ({subkegiatans.length} Subkegiatan)
          </h3>
          <div className="overflow-x-auto border border-slate-200 rounded-lg">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 font-semibold text-slate-700">
                  <th className="py-2 px-3 text-center w-8">No</th>
                  <th className="py-2 px-3">Kode</th>
                  <th className="py-2 px-3">Subkegiatan</th>
                  <th className="py-2 px-3 text-right">Pagu</th>
                  <th className="py-2 px-3 text-right">Realisasi</th>
                  <th className="py-2 px-3 text-right">Sisa</th>
                  <th className="py-2 px-3 text-right">%</th>
                  <th className="py-2 px-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {subkegiatans.map((sub, idx) => (
                  <tr key={sub.kode}>
                    <td className="py-1.5 px-3 text-center font-mono">{idx + 1}</td>
                    <td className="py-1.5 px-3 font-mono whitespace-nowrap">{sub.kode}</td>
                    <td className="py-1.5 px-3">{sub.nama}</td>
                    <td className="py-1.5 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                      {formatRupiah(sub.paguAktif)}
                    </td>
                    <td className="py-1.5 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                      {formatRupiah(sub.realisasi)}
                    </td>
                    <td className="py-1.5 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                      {formatRupiah(sub.sisa)}
                    </td>
                    <td className="py-1.5 px-3 text-right font-mono tabular-nums font-semibold">
                      {formatPersen(sub.persentase, 1)}
                    </td>
                    <td className="py-1.5 px-3 whitespace-nowrap">
                      {getStatusLabel(sub.status)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Blok Pengesahan */}
        <div className="pt-6 flex justify-end">
          <div className="text-xs text-slate-800 w-full sm:w-auto sm:min-w-[260px]">
            <div>Mbay, {formatTanggal(snapshot.tanggalDiperbarui)}</div>
            <div className="mt-0.5">Kepala BAPPERIDA / Pengguna Anggaran,</div>
            <div className="mt-14 font-bold underline">{settings.kepalaBadanNama}</div>
            <div>NIP. {settings.kepalaBadanNip}</div>
          </div>
        </div>
      </article>
    </div>
  );
}

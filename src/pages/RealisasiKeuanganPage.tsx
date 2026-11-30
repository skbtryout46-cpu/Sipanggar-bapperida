import { useMemo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { BudgetPhase, BudgetSnapshot } from '../types/budget';
import {
  summarizeByKategoriBelanja,
  summarizeBySumberDana,
  summarizeGlobals,
} from '../utils/budgetAnalytics';
import {
  formatPersen,
  formatRupiah,
  formatRupiahRingkas,
} from '../utils/formatters';

interface RealisasiKeuanganPageProps {
  snapshot: BudgetSnapshot;
  phase: BudgetPhase;
}

export function RealisasiKeuanganPage({
  snapshot,
  phase,
}: RealisasiKeuanganPageProps) {
  const globals = useMemo(
    () => summarizeGlobals(snapshot.items, phase),
    [snapshot.items, phase],
  );
  const bySumberDana = useMemo(
    () => summarizeBySumberDana(snapshot.items, phase),
    [snapshot.items, phase],
  );
  const byKategori = useMemo(
    () => summarizeByKategoriBelanja(snapshot.items, phase),
    [snapshot.items, phase],
  );
  const cr = snapshot.cashReconciliation;

  return (
    <div className="space-y-5">
      {/* KPI Bar */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5 2xl:gap-4">
        <div className="bg-white rounded-xl border border-slate-200 p-4 2xl:p-5 min-w-0">
          <div className="text-xs font-medium text-slate-500">
            Total Realisasi SPJ Terverifikasi
          </div>
          <div className="mt-1.5 text-lg lg:text-xl 2xl:text-2xl font-extrabold font-mono tabular-nums text-emerald-700 whitespace-nowrap">
            {formatRupiah(globals.realisasi)}
          </div>
          <div className="mt-1.5 text-xs text-slate-500 break-words">
            Dari Pagu {formatRupiah(globals.paguAktif)} ({formatPersen(globals.persentase)})
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-4 2xl:p-5 min-w-0">
          <div className="text-xs font-medium text-slate-500">
            Penerimaan SP2D &amp; Pajak (LPJ)
          </div>
          <div className="mt-1.5 text-lg lg:text-xl 2xl:text-2xl font-extrabold font-mono tabular-nums text-blue-900 whitespace-nowrap">
            {cr ? formatRupiah(cr.jumlahPenerimaan) : 'Belum tersedia'}
          </div>
          <div className="mt-1.5 text-xs text-slate-500 break-words">
            {cr ? `SP2D: ${formatRupiah(cr.penerimaanSp2d)}` : 'Unggah lembar rekonsiliasi kas'}
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-4 2xl:p-5 min-w-0">
          <div className="text-xs font-medium text-slate-500">
            Saldo Kas Bendahara Pengeluaran
          </div>
          <div className="mt-1.5 text-lg lg:text-xl 2xl:text-2xl font-extrabold font-mono tabular-nums text-slate-900 whitespace-nowrap">
            {cr ? formatRupiah(cr.saldoKas) : 'Belum tersedia'}
          </div>
          <div className="mt-1.5 text-xs text-slate-500 break-words">
            {cr ? `Jumlah Pengeluaran: ${formatRupiah(cr.jumlahPengeluaran)}` : '—'}
          </div>
        </div>
      </div>

      {/* Grafik & Tabel Sumber Dana */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <section className="xl:col-span-5 bg-white rounded-xl border border-slate-200 p-4 2xl:p-5 min-w-0">
          <h2 className="text-base font-bold text-slate-900">
            Realisasi Berdasarkan Sumber Dana
          </h2>
          <p className="text-xs text-slate-500 mt-0.5 mb-4">
            Perbandingan pagu dan realisasi SPJ menurut sumber pendanaan
          </p>
          <div className="h-[280px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={bySumberDana}
                margin={{ top: 8, right: 10, left: 4, bottom: 8 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis
                  dataKey="sumberDana"
                  tick={{ fontSize: 11, fill: '#475569' }}
                  axisLine={{ stroke: '#cbd5e1' }}
                  tickLine={false}
                />
                <YAxis
                  tickFormatter={(v) => formatRupiahRingkas(Number(v))}
                  tick={{ fontSize: 11, fill: '#475569' }}
                  axisLine={false}
                  tickLine={false}
                  width={72}
                />
                <Tooltip
                  formatter={(value) => formatRupiah(Number(value))}
                  contentStyle={{
                    borderRadius: '8px',
                    border: '1px solid #e2e8f0',
                    fontSize: '12px',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar dataKey="paguAktif" name="Pagu Aktif" fill="#1e3a8a" radius={[4, 4, 0, 0]} />
                <Bar dataKey="realisasi" name="Realisasi SPJ" fill="#16a34a" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="xl:col-span-7 bg-white rounded-xl border border-slate-200 overflow-hidden min-w-0">
          <div className="px-5 py-4 border-b border-slate-200">
            <h2 className="text-base font-bold text-slate-900">
              Rekapitulasi Realisasi per Sumber Dana &amp; Jenis Belanja
            </h2>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                  <th className="py-2.5 px-4">Sumber Dana</th>
                  <th className="py-2.5 px-3 text-right">Jml Rekening</th>
                  <th className="py-2.5 px-3 text-right">Pagu Aktif</th>
                  <th className="py-2.5 px-3 text-right">Realisasi SPJ</th>
                  <th className="py-2.5 px-3 text-right">Sisa Pagu</th>
                  <th className="py-2.5 px-4 text-right">Serapan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {bySumberDana.map((s) => (
                  <tr key={s.sumberDana} className="hover:bg-slate-50/70">
                    <td className="py-2.5 px-4 font-semibold text-slate-900">
                      {s.sumberDana}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-600">
                      {s.jumlahRekening}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                      {formatRupiah(s.paguAktif)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-emerald-700 font-semibold whitespace-nowrap">
                      {formatRupiah(s.realisasi)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-amber-700 whitespace-nowrap">
                      {formatRupiah(s.sisa)}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums font-bold">
                      {formatPersen(s.persentase, 1)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="px-5 py-3 bg-slate-50 border-y border-slate-200 text-xs font-bold text-slate-800">
            Ringkasan Berdasarkan Kelompok Jenis Belanja
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-white border-b border-slate-200 text-slate-600 font-semibold">
                  <th className="py-2.5 px-4">Kelompok Belanja</th>
                  <th className="py-2.5 px-3 text-right">Pagu Aktif</th>
                  <th className="py-2.5 px-3 text-right">Realisasi SPJ</th>
                  <th className="py-2.5 px-3 text-right">Sisa</th>
                  <th className="py-2.5 px-4 text-right">Serapan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {byKategori.map((k) => (
                  <tr key={k.kategoriKode} className="hover:bg-slate-50/70">
                    <td className="py-2.5 px-4">
                      <span className="font-mono font-semibold text-blue-900 mr-2">
                        {k.kategoriKode}
                      </span>
                      <span className="font-semibold text-slate-900">{k.kategoriNama}</span>
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                      {formatRupiah(k.paguAktif)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-emerald-700 font-semibold whitespace-nowrap">
                      {formatRupiah(k.realisasi)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-amber-700 whitespace-nowrap">
                      {formatRupiah(k.sisa)}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums font-bold">
                      {formatPersen(k.persentase, 1)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      {/* Rekonsiliasi Kas Bendahara Pengeluaran (Halaman 14 Kertas Kerja LPJ) */}
      {cr && (
        <section className="bg-white rounded-xl border border-slate-200 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Rekonsiliasi Kas Bendahara Pengeluaran (LPJ Pengesahan Keuangan)
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Pengguna Anggaran: {cr.penggunaAnggaranNama} · NIP {cr.penggunaAnggaranNip}
              </p>
            </div>
            <div className="text-xs font-mono tabular-nums font-bold text-blue-900">
              Saldo Kas Akhir: {formatRupiah(cr.saldoKas)}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 divide-y lg:divide-y-0 lg:divide-x divide-slate-200">
            {/* Penerimaan */}
            <div className="p-4 sm:p-5 min-w-0">
              <h3 className="text-sm font-bold text-slate-900 mb-3">
                A. Penerimaan Kas &amp; Pemotongan Pajak
              </h3>
              <dl className="divide-y divide-slate-100 text-xs">
                <div className="py-2 flex justify-between gap-3">
                  <dt className="text-slate-600 min-w-0">SP2D (LS + UP/GU/TU)</dt>
                  <dd className="font-mono tabular-nums font-semibold text-slate-900 shrink-0">
                    {formatRupiah(cr.penerimaanSp2d)}
                  </dd>
                </div>
                <div className="py-2 flex justify-between gap-3">
                  <dt className="text-slate-600 min-w-0">Potongan Pajak — PPN</dt>
                  <dd className="font-mono tabular-nums text-slate-800 shrink-0">{formatRupiah(cr.pajakPpn)}</dd>
                </div>
                <div className="py-2 flex justify-between gap-3">
                  <dt className="text-slate-600 min-w-0">Potongan Pajak — PPh-21</dt>
                  <dd className="font-mono tabular-nums text-slate-800 shrink-0">{formatRupiah(cr.pajakPph21)}</dd>
                </div>
                <div className="py-2 flex justify-between gap-3">
                  <dt className="text-slate-600 min-w-0">Potongan Pajak — PPh-22</dt>
                  <dd className="font-mono tabular-nums text-slate-800 shrink-0">{formatRupiah(cr.pajakPph22)}</dd>
                </div>
                <div className="py-2 flex justify-between gap-3">
                  <dt className="text-slate-600 min-w-0">Potongan Pajak — PPh-23</dt>
                  <dd className="font-mono tabular-nums text-slate-800 shrink-0">{formatRupiah(cr.pajakPph23)}</dd>
                </div>
                <div className="py-2 flex justify-between gap-3">
                  <dt className="text-slate-600 min-w-0">Lain-lain (Pajak Catering)</dt>
                  <dd className="font-mono tabular-nums text-slate-800 shrink-0">{formatRupiah(cr.lainLainCatering)}</dd>
                </div>
                <div className="py-2 flex justify-between gap-3">
                  <dt className="text-slate-600 min-w-0">Contra Post (CP)</dt>
                  <dd className="font-mono tabular-nums text-slate-800 shrink-0">{formatRupiah(cr.cpPenerimaan)}</dd>
                </div>
                <div className="pt-3 flex justify-between gap-3 font-bold text-slate-900">
                  <dt className="min-w-0">Jumlah Penerimaan</dt>
                  <dd className="font-mono tabular-nums text-blue-900 shrink-0">
                    {formatRupiah(cr.jumlahPenerimaan)}
                  </dd>
                </div>
              </dl>
            </div>

            {/* Pengeluaran */}
            <div className="p-4 sm:p-5 min-w-0">
              <h3 className="text-sm font-bold text-slate-900 mb-3">
                B. Pengeluaran SPJ &amp; Penyetoran Pajak
              </h3>
              <dl className="divide-y divide-slate-100 text-xs">
                <div className="py-2 flex justify-between gap-3">
                  <dt className="text-slate-600 min-w-0">SPJ (LS + UP/GU/TU)</dt>
                  <dd className="font-mono tabular-nums font-semibold text-slate-900 shrink-0">
                    {formatRupiah(cr.pengeluaranSpj)}
                  </dd>
                </div>
                <div className="py-2 flex justify-between gap-3">
                  <dt className="text-slate-600 min-w-0">Penyetoran Pajak — PPN</dt>
                  <dd className="font-mono tabular-nums text-slate-800 shrink-0">{formatRupiah(cr.penyetoranPpn)}</dd>
                </div>
                <div className="py-2 flex justify-between gap-3">
                  <dt className="text-slate-600 min-w-0">Penyetoran Pajak — PPh-21</dt>
                  <dd className="font-mono tabular-nums text-slate-800 shrink-0">{formatRupiah(cr.penyetoranPph21)}</dd>
                </div>
                <div className="py-2 flex justify-between gap-3">
                  <dt className="text-slate-600 min-w-0">Penyetoran Pajak — PPh-22</dt>
                  <dd className="font-mono tabular-nums text-slate-800 shrink-0">{formatRupiah(cr.penyetoranPph22)}</dd>
                </div>
                <div className="py-2 flex justify-between gap-3">
                  <dt className="text-slate-600 min-w-0">Penyetoran Pajak — PPh-23</dt>
                  <dd className="font-mono tabular-nums text-slate-800 shrink-0">{formatRupiah(cr.penyetoranPph23)}</dd>
                </div>
                <div className="py-2 flex justify-between gap-3">
                  <dt className="text-slate-600 min-w-0">Penyetoran Lain-lain (Catering)</dt>
                  <dd className="font-mono tabular-nums text-slate-800 shrink-0">{formatRupiah(cr.penyetoranCatering)}</dd>
                </div>
                <div className="py-2 flex justify-between gap-3">
                  <dt className="text-slate-600 min-w-0">CP / UYHD</dt>
                  <dd className="font-mono tabular-nums text-slate-800 shrink-0">
                    {formatRupiah(cr.cpPengeluaran + cr.uyhd)}
                  </dd>
                </div>
                <div className="pt-3 flex justify-between gap-3 font-bold text-slate-900">
                  <dt className="min-w-0">Jumlah Pengeluaran</dt>
                  <dd className="font-mono tabular-nums text-emerald-700 shrink-0">
                    {formatRupiah(cr.jumlahPengeluaran)}
                  </dd>
                </div>
              </dl>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}

import { useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, Save } from 'lucide-react';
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
import {
  BudgetPhase,
  BudgetSnapshot,
  QuarterlySnapshotEntry,
  UserAccount,
} from '../types/budget';
import { summarizeGlobals } from '../utils/budgetAnalytics';
import {
  formatPersen,
  formatRupiah,
  formatRupiahRingkas,
} from '../utils/formatters';

interface MonitoringTriwulanPageProps {
  snapshot: BudgetSnapshot;
  phase: BudgetPhase;
  user: UserAccount;
  onUpdateQuarterlyData: (
    quarterlyData: QuarterlySnapshotEntry[],
    historisLengkap: boolean,
  ) => void;
}

export function MonitoringTriwulanPage({
  snapshot,
  phase,
  user,
  onUpdateQuarterlyData,
}: MonitoringTriwulanPageProps) {
  const globals = useMemo(
    () => summarizeGlobals(snapshot.items, phase),
    [snapshot.items, phase],
  );

  // State untuk input kumulatif historis TW1, TW2, TW3 agar bisa menghitung serapan murni per triwulan tanpa double counting
  const existingTw1 = snapshot.quarterlyData.find((q) => q.triwulan === 'TW1');
  const existingTw2 = snapshot.quarterlyData.find((q) => q.triwulan === 'TW2');
  const existingTw3 = snapshot.quarterlyData.find((q) => q.triwulan === 'TW3');

  const [kumTw1Input, setKumTw1Input] = useState<string>(
    existingTw1?.realisasiKumulatif != null ? String(existingTw1.realisasiKumulatif) : '',
  );
  const [kumTw2Input, setKumTw2Input] = useState<string>(
    existingTw2?.realisasiKumulatif != null ? String(existingTw2.realisasiKumulatif) : '',
  );
  const [kumTw3Input, setKumTw3Input] = useState<string>(
    existingTw3?.realisasiKumulatif != null ? String(existingTw3.realisasiKumulatif) : '',
  );
  const [feedback, setFeedback] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string>('');

  const handleSaveHistoricalCumulative = (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback('');
    setErrorMsg('');

    const k1 = Number(kumTw1Input.replace(/[^\d]/g, ''));
    const k2 = Number(kumTw2Input.replace(/[^\d]/g, ''));
    const k3 = Number(kumTw3Input.replace(/[^\d]/g, ''));
    const k4 = globals.realisasi;

    if (!kumTw1Input.trim() || !kumTw2Input.trim() || !kumTw3Input.trim()) {
      setErrorMsg('Isi ketiga nilai kumulatif tervalidasi (TW I, TW II, dan TW III) untuk menghitung selisih antarperiode.');
      return;
    }

    if (k1 > k2 || k2 > k3 || k3 > k4) {
      setErrorMsg(
        `Nilai kumulatif harus berurutan naik (TW I ≤ TW II ≤ TW III ≤ TW IV ${formatRupiah(k4)}) agar selisih triwulan tidak bernilai negatif.`,
      );
      return;
    }

    const updated: QuarterlySnapshotEntry[] = [
      {
        triwulan: 'TW1',
        label: 'Triwulan I',
        rentangBulan: 'Januari – Maret',
        paguTarget: Math.round(globals.paguAktif * 0.25),
        realisasiBulanBerjalan: k1,
        realisasiKumulatif: k1,
        tervalidasi: true,
        catatan: 'Realisasi murni TW I berdasarkan kumulatif s.d. Maret.',
      },
      {
        triwulan: 'TW2',
        label: 'Triwulan II',
        rentangBulan: 'April – Juni',
        paguTarget: Math.round(globals.paguAktif * 0.25),
        realisasiBulanBerjalan: k2 - k1,
        realisasiKumulatif: k2,
        tervalidasi: true,
        catatan: 'Dihitung dari selisih Kumulatif TW II dikurangi Kumulatif TW I.',
      },
      {
        triwulan: 'TW3',
        label: 'Triwulan III',
        rentangBulan: 'Juli – September',
        paguTarget: Math.round(globals.paguAktif * 0.25),
        realisasiBulanBerjalan: k3 - k2,
        realisasiKumulatif: k3,
        tervalidasi: true,
        catatan: 'Dihitung dari selisih Kumulatif TW III dikurangi Kumulatif TW II.',
      },
      {
        triwulan: 'TW4',
        label: 'Triwulan IV',
        rentangBulan: 'Oktober – Desember',
        paguTarget: Math.round(globals.paguAktif * 0.25),
        realisasiBulanBerjalan: k4 - k3,
        realisasiKumulatif: k4,
        tervalidasi: true,
        catatan: 'Dihitung dari selisih Kumulatif TW IV dikurangi Kumulatif TW III.',
      },
    ];

    onUpdateQuarterlyData(updated, true);
    setFeedback(
      'Data historis kumulatif Triwulan I–IV berhasil divalidasi dan selisih realisasi murni antar-triwulan telah dihitung.',
    );
  };

  const chartData = snapshot.quarterlyData.map((q) => ({
    name: q.label,
    paguTarget: q.paguTarget,
    realisasiMurni: q.realisasiBulanBerjalan ?? 0,
    realisasiKumulatif: q.realisasiKumulatif ?? 0,
  }));

  return (
    <div className="space-y-5 sm:space-y-6">
      {/* Peringatan Metodologi Anti Double-Counting */}
      <div
        className={`flex items-start gap-3 p-4 rounded-xl border text-xs sm:text-sm ${
          snapshot.quarterlyHistorisLengkap
            ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
            : 'bg-amber-50 border-amber-200 text-amber-900'
        }`}
      >
        {snapshot.quarterlyHistorisLengkap ? (
          <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
        ) : (
          <AlertTriangle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
        )}
        <div>
          <div className="font-bold">
            {snapshot.quarterlyHistorisLengkap
              ? 'Data Historis Triwulan I–IV Lengkap & Tervalidasi (Non-Kumulatif)'
              : 'Data Historis Bulanan Triwulan I–III Belum Tersedia Lengkap'}
          </div>
          <p className="mt-1 leading-relaxed text-xs">
            Prinsip Perhitungan SIPANGGAR: Nilai realisasi kumulatif antarbulan tidak boleh dijumlahkan langsung karena akan menyebabkan penghitungan ganda (double counting). Realisasi murni tiap triwulan dihitung menggunakan data bulan berjalan tervalidasi atau selisih kumulatif antarperiode yang telah dikonfirmasi.
          </p>
        </div>
      </div>

      {/* Grafik Perbandingan Triwulan */}
      <section className="bg-white rounded-xl border border-slate-200 p-4 sm:p-5">
        <div className="mb-4">
          <h2 className="text-base font-bold text-slate-900">
            Grafik Target vs Realisasi Triwulan I – IV (TA {snapshot.tahunAnggaran})
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            {snapshot.quarterlyHistorisLengkap
              ? 'Menampilkan target pagu, realisasi murni masing-masing triwulan, serta kurva kumulatif.'
              : 'Karena data historis TW I–III belum diisi, grafik hanya menampilkan posisi kumulatif tervalidasi pada Triwulan IV.'}
          </p>
        </div>
        <div className="h-[260px] sm:h-[300px] lg:h-[320px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData} margin={{ top: 10, right: 16, left: 6, bottom: 8 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
              <XAxis
                dataKey="name"
                tick={{ fontSize: 12, fill: '#334155' }}
                axisLine={{ stroke: '#cbd5e1' }}
                tickLine={false}
              />
              <YAxis
                tickFormatter={(v) => formatRupiahRingkas(Number(v))}
                tick={{ fontSize: 11, fill: '#475569' }}
                axisLine={false}
                tickLine={false}
                width={78}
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
              <Bar dataKey="paguTarget" name="Target Pagu" fill="#94a3b8" radius={[4, 4, 0, 0]} />
              {snapshot.quarterlyHistorisLengkap && (
                <Bar
                  dataKey="realisasiMurni"
                  name="Realisasi Murni Triwulan"
                  fill="#16a34a"
                  radius={[4, 4, 0, 0]}
                />
              )}
              <Bar
                dataKey="realisasiKumulatif"
                name="Realisasi Kumulatif s.d. Periode"
                fill="#1d4ed8"
                radius={[4, 4, 0, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      {/* Tabel Rekapitulasi Triwulan */}
      <section className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200">
          <h2 className="text-base font-bold text-slate-900">
            Rincian Evaluasi Serapan per Triwulan
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs sm:text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <th className="py-3 px-4">Triwulan</th>
                <th className="py-3 px-4">Periode Bulan</th>
                <th className="py-3 px-4 text-right whitespace-nowrap">Target Pagu</th>
                <th className="py-3 px-4 text-right whitespace-nowrap">Realisasi Murni</th>
                <th className="py-3 px-4 text-right whitespace-nowrap">Realisasi Kumulatif</th>
                <th className="py-3 px-4 text-right whitespace-nowrap">% Kumulatif</th>
                <th className="py-3 px-4">Keterangan Validasi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {snapshot.quarterlyData.map((q) => {
                const pctKum =
                  q.realisasiKumulatif != null && globals.paguAktif > 0
                    ? (q.realisasiKumulatif / globals.paguAktif) * 100
                    : null;
                return (
                  <tr key={q.triwulan} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 font-bold text-slate-900">{q.label}</td>
                    <td className="py-3 px-4 text-slate-600">{q.rentangBulan}</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums whitespace-nowrap">
                      {formatRupiah(q.paguTarget)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-emerald-700 font-semibold whitespace-nowrap">
                      {q.realisasiBulanBerjalan != null
                        ? formatRupiah(q.realisasiBulanBerjalan)
                        : 'Belum tersedia'}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-blue-900 font-semibold whitespace-nowrap">
                      {q.realisasiKumulatif != null
                        ? formatRupiah(q.realisasiKumulatif)
                        : 'Belum tersedia'}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums font-bold">
                      {pctKum != null ? formatPersen(pctKum, 1) : '—'}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600 max-w-[300px]">
                      {q.catatan || (q.tervalidasi ? 'Tervalidasi' : 'Menunggu data historis')}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Form Validasi Kumulatif Historis (Admin Only) */}
      {user.role === 'admin' && (
        <section className="bg-white rounded-xl border border-slate-200 p-4 sm:p-5">
          <h3 className="text-base font-bold text-slate-900">
            Konfirmasi Data Kumulatif Historis (TW I – TW III)
          </h3>
          <p className="text-xs text-slate-500 mt-1">
            Jika Bagian Keuangan memiliki nilai SPJ kumulatif dari LPJ Triwulan I, II, dan III sebelumnya, masukkan di sini untuk menghitung realisasi murni per triwulan secara otomatis tanpa penghitungan ganda.
          </p>

          <form onSubmit={handleSaveHistoricalCumulative} className="mt-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 items-end">
            <div>
              <label htmlFor="tw1-kum" className="block text-xs font-semibold text-slate-700 mb-1">
                Kumulatif s.d. TW I (Rp)
              </label>
              <input
                id="tw1-kum"
                type="text"
                value={kumTw1Input}
                onChange={(e) => setKumTw1Input(e.target.value)}
                placeholder="Contoh: 640000000"
                className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
            <div>
              <label htmlFor="tw2-kum" className="block text-xs font-semibold text-slate-700 mb-1">
                Kumulatif s.d. TW II (Rp)
              </label>
              <input
                id="tw2-kum"
                type="text"
                value={kumTw2Input}
                onChange={(e) => setKumTw2Input(e.target.value)}
                placeholder="Contoh: 1450000000"
                className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
            <div>
              <label htmlFor="tw3-kum" className="block text-xs font-semibold text-slate-700 mb-1">
                Kumulatif s.d. TW III (Rp)
              </label>
              <input
                id="tw3-kum"
                type="text"
                value={kumTw3Input}
                onChange={(e) => setKumTw3Input(e.target.value)}
                placeholder="Contoh: 2310000000"
                className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
            <div>
              <button
                type="submit"
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold bg-[#0f2447] text-white hover:bg-blue-900 transition-colors"
              >
                <Save className="w-4 h-4" />
                <span>Hitung &amp; Validasi Triwulan</span>
              </button>
            </div>
          </form>

          {errorMsg && (
            <div className="mt-3 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 font-medium">
              {errorMsg}
            </div>
          )}
          {feedback && (
            <div className="mt-3 p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 font-medium">
              {feedback}
            </div>
          )}
        </section>
      )}
    </div>
  );
}

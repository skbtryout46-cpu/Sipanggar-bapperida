import { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { BudgetPhase, BudgetSnapshot } from '../types/budget';
import {
  getPaguByPhase,
  summarizeGlobals,
  summarizePrograms,
} from '../utils/budgetAnalytics';
import { formatPersen, formatRupiah, getPhaseLabel } from '../utils/formatters';

interface DataAnggaranPageProps {
  snapshot: BudgetSnapshot;
  phase: BudgetPhase;
}

export function DataAnggaranPage({ snapshot, phase }: DataAnggaranPageProps) {
  const [search, setSearch] = useState('');
  const [progFilter, setProgFilter] = useState('ALL');
  const [sumberFilter, setSumberFilter] = useState('ALL');

  const globals = useMemo(
    () => summarizeGlobals(snapshot.items, phase),
    [snapshot.items, phase],
  );
  const programs = useMemo(
    () => summarizePrograms(snapshot.items, phase),
    [snapshot.items, phase],
  );

  const sumberOptions = useMemo(
    () =>
      Array.from(new Set(snapshot.items.map((i) => i.sumberDana))).sort((a, b) =>
        a.localeCompare(b),
      ),
    [snapshot.items],
  );

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return snapshot.items.filter((item) => {
      if (progFilter !== 'ALL' && item.programKode !== progFilter) return false;
      if (sumberFilter !== 'ALL' && item.sumberDana !== sumberFilter) return false;
      if (
        q &&
        !item.uraian.toLowerCase().includes(q) &&
        !item.rekeningKode.toLowerCase().includes(q) &&
        !item.subKegiatanNama.toLowerCase().includes(q) &&
        !item.kegiatanNama.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [snapshot.items, progFilter, sumberFilter, search]);

  const filteredSums = useMemo(() => {
    let induk = 0;
    let perg2 = 0;
    let perub = 0;
    let aktif = 0;
    for (const item of filteredItems) {
      induk += item.anggaranInduk;
      perg2 += item.anggaranPergeseran2;
      perub += item.anggaranPerubahan;
      aktif += getPaguByPhase(item, phase);
    }
    return { induk, perg2, perub, aktif };
  }, [filteredItems, phase]);

  const selisihPerubahanInduk = globals.anggaranPerubahan - globals.anggaranInduk;

  return (
    <div className="space-y-5">
      {/* Phase Comparison Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5 2xl:gap-4">
        <div className="bg-white rounded-xl border border-slate-200 p-4 2xl:p-5 min-w-0">
          <div className="text-xs font-medium text-slate-500">Anggaran Induk</div>
          <div className="mt-1.5 text-base sm:text-lg xl:text-[17px] 2xl:text-xl font-extrabold font-mono tabular-nums text-slate-900 whitespace-nowrap">
            {formatRupiah(globals.anggaranInduk)}
          </div>
          <div className="mt-1.5 text-xs text-slate-500">Penetapan APBD Murni</div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-4 2xl:p-5 min-w-0">
          <div className="text-xs font-medium text-slate-500">Anggaran Pergeseran II</div>
          <div className="mt-1.5 text-base sm:text-lg xl:text-[17px] 2xl:text-xl font-extrabold font-mono tabular-nums text-slate-900 whitespace-nowrap">
            {formatRupiah(globals.anggaranPergeseran2)}
          </div>
          <div className="mt-1.5 text-xs font-mono tabular-nums text-slate-500 break-words">
            Selisih vs Induk: {formatRupiah(globals.anggaranPergeseran2 - globals.anggaranInduk)}
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-4 2xl:p-5 min-w-0">
          <div className="text-xs font-medium text-slate-500">Anggaran Perubahan</div>
          <div className="mt-1.5 text-base sm:text-lg xl:text-[17px] 2xl:text-xl font-extrabold font-mono tabular-nums text-blue-900 whitespace-nowrap">
            {formatRupiah(globals.anggaranPerubahan)}
          </div>
          <div className="mt-1.5 text-xs font-mono tabular-nums text-emerald-700 break-words">
            +{formatRupiah(selisihPerubahanInduk)} dibanding Induk
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-4 2xl:p-5 min-w-0">
          <div className="text-xs font-medium text-slate-500">
            Fase Dipilih Saat Ini
          </div>
          <div className="mt-1.5 text-base sm:text-lg xl:text-[17px] 2xl:text-xl font-extrabold text-slate-900 truncate">
            {getPhaseLabel(phase)}
          </div>
          <div className="mt-1.5 text-xs font-mono tabular-nums text-slate-600 break-words">
            Pagu Aktif: {formatRupiah(globals.paguAktif)}
          </div>
        </div>
      </div>

      {/* Ringkasan Pagu per Program */}
      <section className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200">
          <h2 className="text-base font-bold text-slate-900">
            Perbandingan Pagu Anggaran per Program
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Komparasi Induk, Pergeseran II, dan Perubahan untuk 4 program resmi BAPPERIDA
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs sm:text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <th className="py-3 px-4 whitespace-nowrap">Kode</th>
                <th className="py-3 px-4">Program</th>
                <th className="py-3 px-4 text-right whitespace-nowrap">Induk</th>
                <th className="py-3 px-4 text-right whitespace-nowrap">Pergeseran II</th>
                <th className="py-3 px-4 text-right whitespace-nowrap">Perubahan</th>
                <th className="py-3 px-4 text-right whitespace-nowrap">Selisih (Perub - Induk)</th>
                <th className="py-3 px-4 text-right whitespace-nowrap">Porsi Pagu</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {programs.map((p) => {
                const diff = p.anggaranPerubahan - p.anggaranInduk;
                const share =
                  globals.paguAktif > 0 ? (p.paguAktif / globals.paguAktif) * 100 : 0;
                return (
                  <tr key={p.kode} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 font-mono text-xs font-semibold text-blue-900 whitespace-nowrap">
                      {p.kode}
                    </td>
                    <td className="py-3 px-4 font-semibold text-slate-900 text-xs sm:text-sm">
                      {p.nama}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums whitespace-nowrap">
                      {formatRupiah(p.anggaranInduk)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums whitespace-nowrap">
                      {formatRupiah(p.anggaranPergeseran2)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-blue-900 whitespace-nowrap">
                      {formatRupiah(p.anggaranPerubahan)}
                    </td>
                    <td
                      className={`py-3 px-4 text-right font-mono tabular-nums font-semibold whitespace-nowrap ${
                        diff >= 0 ? 'text-emerald-700' : 'text-red-700'
                      }`}
                    >
                      {diff >= 0 ? '+' : ''}
                      {formatRupiah(diff)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums whitespace-nowrap">
                      {formatPersen(share, 1)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Tabel Rincian Lengkap Rekening Anggaran */}
      <section className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="p-5 border-b border-slate-200 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Rincian Rekening Belanja ({filteredItems.length} dari {snapshot.items.length} item)
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Total Pagu Filter ({getPhaseLabel(phase)}):{' '}
                <strong className="font-mono tabular-nums text-slate-900">
                  {formatRupiah(filteredSums.aktif)}
                </strong>
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3">
            <div className="sm:col-span-2 lg:col-span-5 relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari uraian rekening, kode rekening, atau subkegiatan..."
                className="w-full pl-9 pr-3 py-2 text-xs rounded-lg border border-slate-200 bg-slate-50 text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
            <div className="lg:col-span-4">
              <select
                aria-label="Filter Program Data Anggaran"
                value={progFilter}
                onChange={(e) => setProgFilter(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 bg-slate-50 text-slate-800"
              >
                <option value="ALL">Semua Program</option>
                {programs.map((p) => (
                  <option key={p.kode} value={p.kode}>
                    {p.kode} — {p.nama}
                  </option>
                ))}
              </select>
            </div>
            <div className="lg:col-span-3">
              <select
                aria-label="Filter Sumber Dana"
                value={sumberFilter}
                onChange={(e) => setSumberFilter(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 bg-slate-50 text-slate-800"
              >
                <option value="ALL">Semua Sumber Dana</option>
                {sumberOptions.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        <div className="overflow-x-auto max-h-[540px]">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="sticky top-0 z-10 bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
              <tr>
                <th className="py-2.5 px-3 whitespace-nowrap">Subkegiatan</th>
                <th className="py-2.5 px-3 whitespace-nowrap">Kode Rekening</th>
                <th className="py-2.5 px-3">Uraian Belanja</th>
                <th className="py-2.5 px-3 whitespace-nowrap">Sumber Dana</th>
                <th className="py-2.5 px-3 text-right whitespace-nowrap">Induk</th>
                <th className="py-2.5 px-3 text-right whitespace-nowrap">Pergeseran II</th>
                <th className="py-2.5 px-3 text-right whitespace-nowrap">Perubahan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredItems.map((item) => (
                <tr key={item.id} className="hover:bg-slate-50/80">
                  <td className="py-2.5 px-3 max-w-[230px]">
                    <div className="font-mono text-[11px] text-blue-800 font-semibold">
                      {item.subKegiatanKode}
                    </div>
                    <div className="text-slate-600 truncate" title={item.subKegiatanNama}>
                      {item.subKegiatanNama}
                    </div>
                  </td>
                  <td className="py-2.5 px-3 font-mono text-slate-700 whitespace-nowrap">
                    {item.rekeningKode}
                  </td>
                  <td className="py-2.5 px-3 font-medium text-slate-900 min-w-[200px]">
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
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold text-slate-900 whitespace-nowrap">
                    {formatRupiah(item.anggaranPerubahan)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

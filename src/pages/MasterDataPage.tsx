import { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { BudgetPhase, BudgetSnapshot } from '../types/budget';
import {
  summarizeBySumberDana,
  summarizeKegiatan,
  summarizePrograms,
  summarizeSubkegiatan,
} from '../utils/budgetAnalytics';
import { formatRupiah } from '../utils/formatters';

interface MasterDataPageProps {
  snapshot: BudgetSnapshot;
  phase: BudgetPhase;
}

type MasterTab = 'program' | 'kegiatan' | 'subkegiatan' | 'rekening' | 'sumber_dana';

export function MasterDataPage({ snapshot, phase }: MasterDataPageProps) {
  const [tab, setTab] = useState<MasterTab>('program');
  const [search, setSearch] = useState('');

  const programs = useMemo(
    () => summarizePrograms(snapshot.items, phase),
    [snapshot.items, phase],
  );
  const kegiatans = useMemo(
    () => summarizeKegiatan(snapshot.items, phase),
    [snapshot.items, phase],
  );
  const subkegiatans = useMemo(
    () => summarizeSubkegiatan(snapshot.items, phase),
    [snapshot.items, phase],
  );
  const sumberDanaList = useMemo(
    () => summarizeBySumberDana(snapshot.items, phase),
    [snapshot.items, phase],
  );

  const uniqueRekening = useMemo(() => {
    const map = new Map<string, { kode: string; uraian: string; kategori: string; count: number }>();
    for (const item of snapshot.items) {
      const existing = map.get(item.rekeningKode);
      if (!existing) {
        map.set(item.rekeningKode, {
          kode: item.rekeningKode,
          uraian: item.uraian,
          kategori: item.kategoriNama,
          count: 1,
        });
      } else {
        existing.count += 1;
      }
    }
    return Array.from(map.values()).sort((a, b) => a.kode.localeCompare(b.kode));
  }, [snapshot.items]);

  const q = search.trim().toLowerCase();

  return (
    <div className="space-y-5">
      <section className="bg-white rounded-xl border border-slate-200 p-4 sm:p-5">
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3.5">
          <div className="min-w-0">
            <h2 className="text-base font-bold text-slate-900">
              Referensi Master Data Anggaran
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Diekstrak otomatis dari kertas kerja pengesahan keuangan aktif ({programs.length} Program resmi, {kegiatans.length} Kegiatan, {subkegiatans.length} Subkegiatan)
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg border border-slate-200 max-w-full">
            {(
              [
                { id: 'program', label: `Program (${programs.length})` },
                { id: 'kegiatan', label: `Kegiatan (${kegiatans.length})` },
                { id: 'subkegiatan', label: `Subkegiatan (${subkegiatans.length})` },
                { id: 'rekening', label: `Kode Rekening (${uniqueRekening.length})` },
                { id: 'sumber_dana', label: `Sumber Dana (${sumberDanaList.length})` },
              ] as Array<{ id: MasterTab; label: string }>
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  setTab(t.id);
                  setSearch('');
                }}
                className={`px-2.5 sm:px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                  tab === t.id
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-4 relative max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari kode atau nama referensi..."
            className="w-full pl-9 pr-3 py-2 text-xs rounded-lg border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
          />
        </div>
      </section>

      <section className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="overflow-x-auto">
          {tab === 'program' && (
            <table className="w-full text-left border-collapse text-xs sm:text-sm">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4 whitespace-nowrap">Kode Program</th>
                  <th className="py-3 px-4">Nomenklatur Program Resmi</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">Jumlah Kegiatan</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">Jumlah Subkegiatan</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">Pagu Aktif</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {programs
                  .filter(
                    (p) =>
                      !q ||
                      p.kode.toLowerCase().includes(q) ||
                      p.nama.toLowerCase().includes(q),
                  )
                  .map((p) => (
                    <tr key={p.kode} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 font-mono font-semibold text-blue-900 whitespace-nowrap">
                        {p.kode}
                      </td>
                      <td className="py-3 px-4 font-semibold text-slate-900">{p.nama}</td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums">
                        {p.jumlahKegiatan}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums">
                        {p.jumlahSubkegiatan}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold whitespace-nowrap">
                        {formatRupiah(p.paguAktif)}
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          )}

          {tab === 'kegiatan' && (
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                  <th className="py-3 px-4 whitespace-nowrap">Kode Kegiatan</th>
                  <th className="py-3 px-4">Nama Kegiatan</th>
                  <th className="py-3 px-4">Program Induk</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">Subkegiatan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {kegiatans
                  .filter(
                    (k) =>
                      !q ||
                      k.kode.toLowerCase().includes(q) ||
                      k.nama.toLowerCase().includes(q) ||
                      k.programNama.toLowerCase().includes(q),
                  )
                  .map((k) => (
                    <tr key={k.kode} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 font-mono font-semibold text-blue-900 whitespace-nowrap">
                        {k.kode}
                      </td>
                      <td className="py-3 px-4 font-semibold text-slate-900">{k.nama}</td>
                      <td className="py-3 px-4 text-slate-600">{k.programNama}</td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums">
                        {k.jumlahSubkegiatan}
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          )}

          {tab === 'subkegiatan' && (
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                  <th className="py-3 px-4 whitespace-nowrap">Kode Subkegiatan</th>
                  <th className="py-3 px-4">Nama Subkegiatan</th>
                  <th className="py-3 px-4">Kegiatan</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">Item Rekening</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {subkegiatans
                  .filter(
                    (s) =>
                      !q ||
                      s.kode.toLowerCase().includes(q) ||
                      s.nama.toLowerCase().includes(q) ||
                      s.kegiatanNama.toLowerCase().includes(q),
                  )
                  .map((s) => (
                    <tr key={s.kode} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 font-mono font-semibold text-blue-900 whitespace-nowrap">
                        {s.kode}
                      </td>
                      <td className="py-3 px-4 font-semibold text-slate-900">{s.nama}</td>
                      <td className="py-3 px-4 text-slate-600">{s.kegiatanNama}</td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums">
                        {s.rekeningItems.length}
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          )}

          {tab === 'rekening' && (
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                  <th className="py-3 px-4 whitespace-nowrap">Kode Rekening</th>
                  <th className="py-3 px-4">Uraian Rekening</th>
                  <th className="py-3 px-4">Kelompok Belanja</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">Kemunculan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {uniqueRekening
                  .filter(
                    (r) =>
                      !q ||
                      r.kode.toLowerCase().includes(q) ||
                      r.uraian.toLowerCase().includes(q),
                  )
                  .map((r) => (
                    <tr key={r.kode} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 font-mono font-semibold text-blue-900 whitespace-nowrap">
                        {r.kode}
                      </td>
                      <td className="py-3 px-4 font-semibold text-slate-900">{r.uraian}</td>
                      <td className="py-3 px-4 text-slate-600">{r.kategori}</td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums">
                        {r.count} subkegiatan
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          )}

          {tab === 'sumber_dana' && (
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                  <th className="py-3 px-4">Sumber Dana</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">Jumlah Rekening</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">Pagu Aktif</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">Realisasi SPJ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {sumberDanaList
                  .filter((s) => !q || s.sumberDana.toLowerCase().includes(q))
                  .map((s) => (
                    <tr key={s.sumberDana} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 font-semibold text-slate-900">
                        {s.sumberDana}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums">
                        {s.jumlahRekening}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums whitespace-nowrap">
                        {formatRupiah(s.paguAktif)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-emerald-700 font-semibold whitespace-nowrap">
                        {formatRupiah(s.realisasi)}
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          )}
        </div>
      </section>
    </div>
  );
}

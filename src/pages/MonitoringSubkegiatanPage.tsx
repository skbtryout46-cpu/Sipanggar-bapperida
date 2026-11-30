import { useEffect, useMemo, useState } from 'react';
import { ArrowUpDown, Search, X } from 'lucide-react';
import {
  AppSettings,
  BudgetPhase,
  BudgetSnapshot,
  SubkegiatanSummary,
} from '../types/budget';
import {
  countSubkegiatanByStatus,
  summarizeKegiatan,
  summarizePrograms,
  summarizeSubkegiatan,
} from '../utils/budgetAnalytics';
import { formatPersen, formatRupiah } from '../utils/formatters';
import { StatusBadge } from '../components/ui/StatusBadge';
import { SubkegiatanDetailModal } from '../components/modals/SubkegiatanDetailModal';

interface MonitoringSubkegiatanPageProps {
  snapshot: BudgetSnapshot;
  phase: BudgetPhase;
  settings: AppSettings;
  initialKegiatanFilter?: string | null;
  onClearKegiatanFilter?: () => void;
}

export function MonitoringSubkegiatanPage({
  snapshot,
  phase,
  settings,
  initialKegiatanFilter,
  onClearKegiatanFilter,
}: MonitoringSubkegiatanPageProps) {
  const [search, setSearch] = useState('');
  const [progFilter, setProgFilter] = useState('ALL');
  const [kegFilter, setKegFilter] = useState(initialKegiatanFilter || 'ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'belum' | 'rendah' | 'baik'>('ALL');
  const [sortBy, setSortBy] = useState<
    'kode' | 'persen_asc' | 'persen_desc' | 'pagu_desc' | 'sisa_desc'
  >('kode');
  const [selectedSub, setSelectedSub] = useState<SubkegiatanSummary | null>(null);

  useEffect(() => {
    if (initialKegiatanFilter) {
      setKegFilter(initialKegiatanFilter);
      setProgFilter('ALL');
    }
  }, [initialKegiatanFilter]);

  const programs = useMemo(
    () => summarizePrograms(snapshot.items, phase),
    [snapshot.items, phase],
  );
  const kegiatans = useMemo(
    () => summarizeKegiatan(snapshot.items, phase, settings.ambangRealisasiBaik),
    [snapshot.items, phase, settings.ambangRealisasiBaik],
  );
  const subkegiatans = useMemo(
    () => summarizeSubkegiatan(snapshot.items, phase, settings.ambangRealisasiBaik),
    [snapshot.items, phase, settings.ambangRealisasiBaik],
  );
  const counts = useMemo(
    () => countSubkegiatanByStatus(subkegiatans, settings),
    [subkegiatans, settings],
  );

  const selectedKegiatanObj = useMemo(
    () => kegiatans.find((k) => k.kode === kegFilter) || null,
    [kegiatans, kegFilter],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = subkegiatans.filter((s) => {
      if (progFilter !== 'ALL' && s.programKode !== progFilter) return false;
      if (kegFilter !== 'ALL' && s.kegiatanKode !== kegFilter) return false;
      if (statusFilter !== 'ALL' && s.status !== statusFilter) return false;
      if (
        q &&
        !s.nama.toLowerCase().includes(q) &&
        !s.kode.toLowerCase().includes(q) &&
        !s.kegiatanNama.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });

    list.sort((a, b) => {
      if (sortBy === 'persen_asc') return a.persentase - b.persentase;
      if (sortBy === 'persen_desc') return b.persentase - a.persentase;
      if (sortBy === 'pagu_desc') return b.paguAktif - a.paguAktif;
      if (sortBy === 'sisa_desc') return b.sisa - a.sisa;
      return a.kode.localeCompare(b.kode);
    });
    return list;
  }, [subkegiatans, progFilter, kegFilter, statusFilter, search, sortBy]);

  return (
    <div className="space-y-5">
      {/* 4 Summary Status Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5 2xl:gap-4">
        <button
          type="button"
          onClick={() => setStatusFilter('ALL')}
          className={`text-left rounded-xl border p-4 2xl:p-5 transition-colors ${
            statusFilter === 'ALL'
              ? 'bg-[#0f2447] text-white border-[#0f2447]'
              : 'bg-white text-slate-900 border-slate-200 hover:bg-slate-50'
          }`}
        >
          <div className={`text-xs font-medium ${statusFilter === 'ALL' ? 'text-blue-200' : 'text-slate-500'}`}>
            Total Subkegiatan
          </div>
          <div className="mt-1.5 text-xl 2xl:text-2xl font-extrabold font-mono tabular-nums">
            {counts.total}
          </div>
          <div className={`mt-1.5 text-xs ${statusFilter === 'ALL' ? 'text-blue-100' : 'text-slate-500'}`}>
            Klik untuk tampilkan semua
          </div>
        </button>

        <button
          type="button"
          onClick={() => setStatusFilter('belum')}
          className={`text-left rounded-xl border p-5 transition-colors ${
            statusFilter === 'belum'
              ? 'bg-red-700 text-white border-red-700'
              : 'bg-white text-slate-900 border-slate-200 hover:bg-red-50/40'
          }`}
        >
          <div className={`text-xs font-medium ${statusFilter === 'belum' ? 'text-red-100' : 'text-red-700'}`}>
            Belum Terealisasi (0%)
          </div>
          <div className="mt-2 text-2xl font-extrabold font-mono tabular-nums">
            {counts.belum}
          </div>
          <div className={`mt-1.5 text-xs ${statusFilter === 'belum' ? 'text-red-100' : 'text-slate-500'}`}>
            Memerlukan percepatan pelaksanaan
          </div>
        </button>

        <button
          type="button"
          onClick={() => setStatusFilter('rendah')}
          className={`text-left rounded-xl border p-5 transition-colors ${
            statusFilter === 'rendah'
              ? 'bg-amber-600 text-white border-amber-600'
              : 'bg-white text-slate-900 border-slate-200 hover:bg-amber-50/40'
          }`}
        >
          <div className={`text-xs font-medium ${statusFilter === 'rendah' ? 'text-amber-100' : 'text-amber-700'}`}>
            Realisasi Rendah (&lt;{settings.ambangRealisasiBaik}%)
          </div>
          <div className="mt-2 text-2xl font-extrabold font-mono tabular-nums">
            {counts.rendah}
          </div>
          <div className={`mt-1.5 text-xs ${statusFilter === 'rendah' ? 'text-amber-100' : 'text-slate-500'}`}>
            Dalam pemantauan berkala
          </div>
        </button>

        <button
          type="button"
          onClick={() => setStatusFilter('baik')}
          className={`text-left rounded-xl border p-5 transition-colors ${
            statusFilter === 'baik'
              ? 'bg-emerald-700 text-white border-emerald-700'
              : 'bg-white text-slate-900 border-slate-200 hover:bg-emerald-50/40'
          }`}
        >
          <div className={`text-xs font-medium ${statusFilter === 'baik' ? 'text-emerald-100' : 'text-emerald-700'}`}>
            Realisasi Baik (≥{settings.ambangRealisasiBaik}%)
          </div>
          <div className="mt-2 text-2xl font-extrabold font-mono tabular-nums">
            {counts.baik}
          </div>
          <div className={`mt-1.5 text-xs ${statusFilter === 'baik' ? 'text-emerald-100' : 'text-slate-500'}`}>
            Sesuai target penyerapan
          </div>
        </button>
      </div>

      {/* Filter + Table */}
      <section className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        {selectedKegiatanObj && (
          <div className="px-5 py-3 bg-blue-50/80 border-b border-blue-200 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="text-blue-950">
              Menampilkan subkegiatan untuk kegiatan{' '}
              <strong className="font-mono">{selectedKegiatanObj.kode}</strong> —{' '}
              <strong>{selectedKegiatanObj.nama}</strong>{' '}
              <span className="text-blue-800">
                (Serapan Kegiatan: {formatPersen(selectedKegiatanObj.persentase, 1)} · Target: {settings.ambangRealisasiBaik}%)
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                setKegFilter('ALL');
                onClearKegiatanFilter?.();
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-white border border-blue-200 text-blue-900 font-semibold hover:bg-blue-50 whitespace-nowrap"
            >
              <X className="w-3.5 h-3.5" />
              <span>Tampilkan Semua Kegiatan</span>
            </button>
          </div>
        )}

        <div className="p-4 sm:p-5 border-b border-slate-200 grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-12 gap-3">
          <div className="sm:col-span-2 xl:col-span-4 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari kode atau nama subkegiatan / kegiatan..."
              className="w-full pl-9 pr-3 py-2 text-xs rounded-lg border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>
          <div className="xl:col-span-3">
            <select
              aria-label="Filter Program"
              value={progFilter}
              onChange={(e) => {
                setProgFilter(e.target.value);
                setKegFilter('ALL');
                onClearKegiatanFilter?.();
              }}
              className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 bg-slate-50"
            >
              <option value="ALL">Semua Program (4 Program)</option>
              {programs.map((p) => (
                <option key={p.kode} value={p.kode}>
                  {p.kode} — {p.nama}
                </option>
              ))}
            </select>
          </div>
          <div className="xl:col-span-3">
            <select
              aria-label="Filter Kegiatan"
              value={kegFilter}
              onChange={(e) => {
                setKegFilter(e.target.value);
                if (e.target.value === 'ALL') onClearKegiatanFilter?.();
              }}
              className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 bg-slate-50"
            >
              <option value="ALL">Semua Kegiatan ({kegiatans.length})</option>
              {kegiatans
                .filter((k) => progFilter === 'ALL' || k.programKode === progFilter)
                .map((k) => (
                  <option key={k.kode} value={k.kode}>
                    {k.kode} — {k.nama} ({formatPersen(k.persentase, 0)})
                  </option>
                ))}
            </select>
          </div>
          <div className="sm:col-span-2 xl:col-span-2 flex items-center gap-2">
            <ArrowUpDown className="w-4 h-4 text-slate-400 shrink-0" />
            <select
              aria-label="Urutkan Subkegiatan"
              value={sortBy}
              onChange={(e) =>
                setSortBy(
                  e.target.value as
                    | 'kode'
                    | 'persen_asc'
                    | 'persen_desc'
                    | 'pagu_desc'
                    | 'sisa_desc',
                )
              }
              className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 bg-slate-50"
            >
              <option value="kode">Kode Subkegiatan</option>
              <option value="persen_asc">Realisasi Terendah</option>
              <option value="persen_desc">Realisasi Tertinggi</option>
              <option value="pagu_desc">Pagu Terbesar</option>
              <option value="sisa_desc">Sisa Anggaran Terbesar</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                <th className="py-3 px-3 text-center w-10">No</th>
                <th className="py-3 px-3">Program &amp; Kegiatan</th>
                <th className="py-3 px-3">Subkegiatan</th>
                <th className="py-3 px-3 text-right whitespace-nowrap">Pagu Anggaran</th>
                <th className="py-3 px-3 text-right whitespace-nowrap">Realisasi SPJ</th>
                <th className="py-3 px-3 text-right whitespace-nowrap">Sisa Anggaran</th>
                <th className="py-3 px-3 text-right whitespace-nowrap">%</th>
                <th className="py-3 px-3 whitespace-nowrap">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-slate-500">
                    Tidak ada subkegiatan yang cocok dengan filter yang dipilih.
                  </td>
                </tr>
              ) : (
                filtered.map((sub, idx) => (
                  <tr
                    key={sub.kode}
                    onClick={() => setSelectedSub(sub)}
                    className="hover:bg-blue-50/50 cursor-pointer transition-colors"
                  >
                    <td className="py-3 px-3 text-center font-mono tabular-nums text-slate-500">
                      {idx + 1}
                    </td>
                    <td className="py-3 px-3 max-w-[260px]">
                      <div className="font-semibold text-slate-800 truncate" title={sub.programNama}>
                        {sub.programNama}
                      </div>
                      <div className="text-[11px] text-slate-500 truncate" title={sub.kegiatanNama}>
                        {sub.kegiatanNama}
                      </div>
                    </td>
                    <td className="py-3 px-3 max-w-[280px]">
                      <div className="font-mono text-[11px] text-blue-800 font-semibold">
                        {sub.kode}
                      </div>
                      <div className="font-medium text-slate-900">{sub.nama}</div>
                      <div className="text-[11px] text-slate-400 mt-0.5">
                        {sub.rekeningItems.length} kode rekening · Klik untuk rincian
                      </div>
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                      {formatRupiah(sub.paguAktif)}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-emerald-700 font-semibold whitespace-nowrap">
                      {formatRupiah(sub.realisasi)}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-amber-700 whitespace-nowrap">
                      {formatRupiah(sub.sisa)}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums font-bold whitespace-nowrap">
                      {formatPersen(sub.persentase, 1)}
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      <StatusBadge status={sub.status} />
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      <SubkegiatanDetailModal
        subkegiatan={selectedSub}
        phase={phase}
        onClose={() => setSelectedSub(null)}
      />
    </div>
  );
}

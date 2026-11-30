import { useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  BarChart2,
  CheckCircle2,
  Clock,
  Coins,
  Info,
  PieChart as PieChartIcon,
  RefreshCw,
  Search,
  Target,
  Wallet,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AppSettings,
  BudgetPhase,
  BudgetSnapshot,
  ImportHistoryEntry,
  KegiatanWarningSummary,
  NavPageId,
  SubkegiatanSummary,
  UserAccount,
} from '../types/budget';
import {
  countSubkegiatanByStatus,
  summarizeGlobals,
  summarizeKegiatan,
  summarizePrograms,
  summarizeSubkegiatan,
} from '../utils/budgetAnalytics';
import {
  formatPersen,
  formatRupiah,
  formatRupiahRingkas,
  formatTanggalWaktu,
  getPhaseLabel,
} from '../utils/formatters';
import { StatusBadge } from '../components/ui/StatusBadge';
import { StorageNoticeBanner } from '../components/ui/StorageNoticeBanner';
import { KegiatanWarningBanner } from '../components/ui/KegiatanWarningBanner';
import { SubkegiatanDetailModal } from '../components/modals/SubkegiatanDetailModal';

interface DashboardPageProps {
  snapshot: BudgetSnapshot;
  phase: BudgetPhase;
  settings: AppSettings;
  importHistory: ImportHistoryEntry[];
  user: UserAccount;
  warningSummary: KegiatanWarningSummary;
  onOpenWarnings: () => void;
  onInspectKegiatan: (kegiatanKode: string) => void;
  onNavigate: (page: NavPageId) => void;
  isSyncing?: boolean;
  onSyncNow?: () => void;
}

const PROGRAM_COLORS = ['#1971f5', '#16a34a', '#f59e0b', '#8b5cf6'];

function formatMiliarShort(val: number): string {
  if (!val) return '0';
  if (val >= 1_000_000_000) {
    return `${(val / 1_000_000_000).toLocaleString('id-ID', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })} M`;
  }
  return `${(val / 1_000_000).toLocaleString('id-ID', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  })} Jt`;
}

export function DashboardPage({
  snapshot,
  phase,
  settings,
  importHistory,
  user,
  warningSummary,
  onOpenWarnings,
  onInspectKegiatan,
  onNavigate,
  isSyncing = false,
  onSyncNow,
}: DashboardPageProps) {
  const [subSearch, setSubSearch] = useState('');
  const [subStatusFilter, setSubStatusFilter] = useState<'ALL' | 'belum' | 'rendah' | 'baik'>('ALL');
  const [kegProgFilter, setKegProgFilter] = useState('ALL');
  const [programView, setProgramView] = useState<'donut' | 'bar'>('donut');
  const [selectedSub, setSelectedSub] = useState<SubkegiatanSummary | null>(null);

  const globals = useMemo(
    () => summarizeGlobals(snapshot.items, phase),
    [snapshot.items, phase],
  );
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
  const statusCounts = useMemo(
    () => countSubkegiatanByStatus(subkegiatans, settings),
    [subkegiatans, settings],
  );

  // Data Grafik 4 Program Resmi
  const programChartData = useMemo(
    () =>
      programs.map((p, idx) => ({
        kode: p.kode,
        name: p.nama,
        shortCode: `Prog. ${p.kode}`,
        pagu: p.paguAktif,
        realisasi: p.realisasi,
        sisa: p.sisa,
        persentase: p.persentase,
        color: PROGRAM_COLORS[idx % PROGRAM_COLORS.length],
      })),
    [programs],
  );

  // Filter Subkegiatan untuk preview panel
  const filteredSubkegiatan = useMemo(() => {
    const q = subSearch.trim().toLowerCase();
    return subkegiatans.filter((s) => {
      if (subStatusFilter !== 'ALL' && s.status !== subStatusFilter) return false;
      if (
        q &&
        !s.nama.toLowerCase().includes(q) &&
        !s.kode.toLowerCase().includes(q) &&
        !s.programNama.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [subkegiatans, subStatusFilter, subSearch]);

  // Filter & Chart Kegiatan (Horizontal Bar Chart)
  const filteredKegiatan = useMemo(() => {
    const list =
      kegProgFilter === 'BELOW_TARGET'
        ? kegiatans.filter(
            (k) => k.paguAktif > 0 && k.persentase < settings.ambangRealisasiBaik,
          )
        : kegiatans.filter(
            (k) => kegProgFilter === 'ALL' || k.programKode === kegProgFilter,
          );
    const sorted =
      kegProgFilter === 'BELOW_TARGET'
        ? [...list].sort((a, b) => a.persentase - b.persentase)
        : [...list].sort((a, b) => b.paguAktif - a.paguAktif);

    return sorted
      .slice(0, 6)
      .map((k) => ({
        kode: k.kode,
        namaPendek:
          k.nama.length > 40 ? `${k.nama.slice(0, 38)}…` : k.nama,
        namaLengkap: k.nama,
        programNama: k.programNama,
        pagu: k.paguAktif,
        realisasi: k.realisasi,
        persentase: k.persentase,
      }));
  }, [kegiatans, kegProgFilter, settings.ambangRealisasiBaik]);

  return (
    <div className="space-y-4 2xl:space-y-5">
      {/* 1. Empat Kartu KPI Utama Berwarna Gradien */}
      <section
        aria-label="Ringkasan Anggaran Utama"
        className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-3.5 2xl:gap-4"
      >
        {/* Kartu 1: Total Pagu Anggaran (Biru) */}
        <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#2374f7] via-[#175cd3] to-[#0f3f9c] text-white p-4 2xl:p-5 shadow-sm">
          <div className="flex items-start gap-2.5 xl:gap-3 2xl:gap-3.5 relative z-10">
            <div className="w-9 h-9 xl:w-10 xl:h-10 2xl:w-11 2xl:h-11 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
              <Wallet className="w-4 h-4 xl:w-5 xl:h-5 2xl:w-6 2xl:h-6 text-white" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-[11px] 2xl:text-xs font-medium text-blue-100">
                Total Pagu Anggaran
              </div>
              <div className="mt-1 text-base sm:text-lg xl:text-[15.5px] 2xl:text-[20px] font-extrabold font-mono tabular-nums tracking-tight whitespace-nowrap">
                {formatRupiah(globals.paguAktif)}
              </div>
              <div className="mt-1 text-[10.5px] 2xl:text-[11px] text-blue-100/90">
                {getPhaseLabel(phase)} · {globals.jumlahProgram} Program Resmi
              </div>
            </div>
          </div>
          <svg
            viewBox="0 0 120 40"
            className="absolute right-2 bottom-0 w-24 xl:w-28 h-9 xl:h-10 text-white/10 pointer-events-none"
            aria-hidden="true"
          >
            <rect x="10" y="24" width="12" height="16" rx="2" fill="currentColor" />
            <rect x="28" y="16" width="12" height="24" rx="2" fill="currentColor" />
            <rect x="46" y="20" width="12" height="20" rx="2" fill="currentColor" />
            <rect x="64" y="10" width="12" height="30" rx="2" fill="currentColor" />
            <rect x="82" y="4" width="12" height="36" rx="2" fill="currentColor" />
          </svg>
        </div>

        {/* Kartu 2: Total Realisasi SPJ (Hijau) */}
        <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#16b364] via-[#0e9350] to-[#066938] text-white p-4 2xl:p-5 shadow-sm">
          <div className="flex items-start gap-2.5 xl:gap-3 2xl:gap-3.5 relative z-10">
            <div className="w-9 h-9 xl:w-10 xl:h-10 2xl:w-11 2xl:h-11 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
              <Coins className="w-4 h-4 xl:w-5 xl:h-5 2xl:w-6 2xl:h-6 text-white" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-[11px] 2xl:text-xs font-medium text-emerald-100">
                Total Realisasi SPJ
              </div>
              <div className="mt-1 text-base sm:text-lg xl:text-[15.5px] 2xl:text-[20px] font-extrabold font-mono tabular-nums tracking-tight whitespace-nowrap">
                {formatRupiah(globals.realisasi)}
              </div>
              <div className="mt-1.5 text-[11px] text-emerald-100/95">
                {globals.jumlahRekening} Rekening Belanja Terverifikasi
              </div>
            </div>
          </div>
          <svg
            viewBox="0 0 120 40"
            className="absolute right-2 bottom-0 w-28 h-10 text-white/10 pointer-events-none"
            aria-hidden="true"
          >
            <rect x="10" y="26" width="12" height="14" rx="2" fill="currentColor" />
            <rect x="28" y="18" width="12" height="22" rx="2" fill="currentColor" />
            <rect x="46" y="12" width="12" height="28" rx="2" fill="currentColor" />
            <rect x="64" y="15" width="12" height="25" rx="2" fill="currentColor" />
            <rect x="82" y="6" width="12" height="34" rx="2" fill="currentColor" />
          </svg>
        </div>

        {/* Kartu 3: Sisa Anggaran (Oranye / Amber) */}
        <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#f7a81b] via-[#e68a00] to-[#c76a00] text-white p-4 2xl:p-5 shadow-sm">
          <div className="flex items-start gap-2.5 xl:gap-3 2xl:gap-3.5 relative z-10">
            <div className="w-9 h-9 xl:w-10 xl:h-10 2xl:w-11 2xl:h-11 rounded-xl bg-white/20 flex items-center justify-center shrink-0">
              <PieChartIcon className="w-4 h-4 xl:w-5 xl:h-5 2xl:w-6 2xl:h-6 text-white" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-[11px] 2xl:text-xs font-medium text-amber-50">
                Sisa Anggaran
              </div>
              <div className="mt-1 text-base sm:text-lg xl:text-[15.5px] 2xl:text-[20px] font-extrabold font-mono tabular-nums tracking-tight whitespace-nowrap">
                {formatRupiah(globals.sisa)}
              </div>
              <div className="mt-1 text-[10.5px] 2xl:text-[11px] text-amber-50/95">
                Pagu Aktif dikurangi Realisasi SPJ
              </div>
            </div>
          </div>
          <svg
            viewBox="0 0 120 40"
            className="absolute right-2 bottom-0 w-24 xl:w-28 h-9 xl:h-10 text-white/12 pointer-events-none"
            aria-hidden="true"
          >
            <rect x="10" y="22" width="12" height="18" rx="2" fill="currentColor" />
            <rect x="28" y="14" width="12" height="26" rx="2" fill="currentColor" />
            <rect x="46" y="18" width="12" height="22" rx="2" fill="currentColor" />
            <rect x="64" y="9" width="12" height="31" rx="2" fill="currentColor" />
            <rect x="82" y="14" width="12" height="26" rx="2" fill="currentColor" />
          </svg>
        </div>

        {/* Kartu 4: Persentase Realisasi (Biru Tua Navy) */}
        <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#163b72] via-[#102c57] to-[#0a1d3b] text-white p-4 2xl:p-5 shadow-sm">
          <div className="flex items-start gap-2.5 xl:gap-3 2xl:gap-3.5 relative z-10">
            <div className="w-9 h-9 xl:w-10 xl:h-10 2xl:w-11 2xl:h-11 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
              <Target className="w-4 h-4 xl:w-5 xl:h-5 2xl:w-6 2xl:h-6 text-white" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-[11px] 2xl:text-xs font-medium text-blue-200">
                Persentase Realisasi
              </div>
              <div className="mt-1 flex items-baseline gap-2.5">
                <span className="text-xl sm:text-2xl xl:text-[22px] 2xl:text-3xl font-extrabold font-mono tabular-nums tracking-tight">
                  {formatPersen(globals.persentase)}
                </span>
              </div>
              <div className="mt-2 w-full h-2 bg-white/15 rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-emerald-400 to-teal-300 rounded-full transition-all duration-300"
                  style={{
                    width: `${Math.min(100, Math.max(0, globals.persentase))}%`,
                  }}
                />
              </div>
              <div className="mt-1 text-[10.5px] 2xl:text-[11px] text-blue-200">
                {globals.jumlahKegiatan} Kegiatan · {globals.jumlahSubkegiatan} Subkegiatan
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 1B. Peringatan Sistem Jika Ada Kegiatan Belum Terserap Sesuai Target */}
      <KegiatanWarningBanner
        summary={warningSummary}
        onOpenAllWarnings={onOpenWarnings}
        onInspectKegiatan={onInspectKegiatan}
      />

      {/* 2. Baris Kedua: Grafik Realisasi per Program */}
      <section className="bg-white rounded-2xl border border-slate-200 p-4 2xl:p-5 shadow-xs flex flex-col justify-between min-w-0">
          <div className="flex items-center justify-between gap-3 mb-3">
            <div className="flex items-center gap-2.5">
              <div className="p-1.5 rounded-lg bg-blue-50 text-[#1971f5]">
                <PieChartIcon className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Realisasi per Program
                </h2>
                <p className="text-[11px] text-slate-500">
                  4 Program Resmi BAPPERIDA Kabupaten Nagekeo
                </p>
              </div>
            </div>

            <div className="inline-flex items-center p-0.5 bg-slate-100 rounded-lg border border-slate-200">
              <button
                type="button"
                onClick={() => setProgramView('donut')}
                className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors ${
                  programView === 'donut'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Donat
              </button>
              <button
                type="button"
                onClick={() => setProgramView('bar')}
                className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors ${
                  programView === 'bar'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Batang
              </button>
            </div>
          </div>

          {programView === 'donut' ? (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-center my-auto">
              {/* Donut Chart dengan Center Total Realisasi */}
              <div className="lg:col-span-4 relative h-[210px] sm:h-[225px] min-w-0">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={programChartData}
                      dataKey="realisasi"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={60}
                      outerRadius={88}
                      paddingAngle={2.5}
                      stroke="#ffffff"
                      strokeWidth={2}
                    >
                      {programChartData.map((entry) => (
                        <Cell key={entry.kode} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      formatter={(value) => formatRupiah(Number(value))}
                      contentStyle={{
                        borderRadius: '10px',
                        border: '1px solid #e2e8f0',
                        fontSize: '12px',
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
                <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none text-center px-4">
                  <div className="text-lg sm:text-xl font-extrabold font-mono tabular-nums text-slate-900">
                    {formatPersen(globals.persentase)}
                  </div>
                  <div className="text-[11px] font-medium text-slate-500">
                    Total Realisasi
                  </div>
                </div>
              </div>

              {/* Legend 4 Program Resmi Lengkap (Tanpa Disingkat) */}
              <div className="lg:col-span-8 grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {programChartData.map((p) => (
                  <div
                    key={p.kode}
                    className="flex items-start justify-between gap-2.5 p-2.5 2xl:p-3 rounded-xl bg-slate-50/80 border border-slate-100 min-w-0"
                  >
                    <div className="flex items-start gap-2 min-w-0">
                      <span
                        className="w-3 h-3 rounded-xs shrink-0 mt-1"
                        style={{ backgroundColor: p.color }}
                        aria-hidden="true"
                      />
                      <div className="min-w-0">
                        <div className="text-[11px] font-bold text-slate-900 leading-snug">
                          {p.name}
                        </div>
                        <div className="text-[10px] font-mono tabular-nums text-slate-500 mt-1 break-words">
                          Realisasi: {formatRupiah(p.realisasi)} / Pagu: {formatRupiah(p.pagu)}
                        </div>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="text-xs font-extrabold font-mono tabular-nums text-slate-900">
                        {formatPersen(p.persentase)}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="h-[260px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={programChartData}
                  margin={{ top: 10, right: 12, left: 4, bottom: 4 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis
                    dataKey="shortCode"
                    tick={{ fontSize: 11, fill: '#334155', fontWeight: 600 }}
                    axisLine={{ stroke: '#cbd5e1' }}
                    tickLine={false}
                  />
                  <YAxis
                    tickFormatter={(v) => formatRupiahRingkas(Number(v))}
                    tick={{ fontSize: 10, fill: '#64748b' }}
                    axisLine={false}
                    tickLine={false}
                    width={70}
                  />
                  <Tooltip
                    formatter={(value) => formatRupiah(Number(value))}
                    labelFormatter={(_, payload) => payload?.[0]?.payload?.name || ''}
                    contentStyle={{
                      borderRadius: '10px',
                      border: '1px solid #e2e8f0',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="pagu" name="Pagu Anggaran" fill="#1971f5" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="realisasi" name="Realisasi SPJ" fill="#16a34a" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>

      {/* 3. Baris Ketiga: Monitoring Subkegiatan (Kiri) + Detail Realisasi Berdasarkan Kegiatan (Kanan) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 2xl:gap-5">
        {/* Kiri: Monitoring Subkegiatan */}
        <section className="xl:col-span-6 bg-white rounded-2xl border border-slate-200 p-4 2xl:p-5 shadow-xs flex flex-col min-w-0">
          <div className="flex items-center justify-between gap-3 mb-3.5">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="p-1.5 rounded-lg bg-red-50 text-red-600 shrink-0">
                <AlertTriangle className="w-4 h-4" />
              </div>
              <h2 className="text-sm sm:text-base font-bold text-slate-900 truncate">
                Monitoring Subkegiatan
              </h2>
            </div>

            <button
              type="button"
              onClick={() => onNavigate('monitoring-subkegiatan')}
              className="inline-flex items-center gap-1 text-xs font-bold text-[#1971f5] hover:text-blue-800 whitespace-nowrap shrink-0"
            >
              <span>Lihat Semua</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* 3 Tinted Summary Boxes */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 mb-3.5">
            <button
              type="button"
              onClick={() =>
                setSubStatusFilter(subStatusFilter === 'belum' ? 'ALL' : 'belum')
              }
              className={`text-left p-3 rounded-xl border transition-all ${
                subStatusFilter === 'belum'
                  ? 'bg-rose-100 border-rose-400 ring-1 ring-rose-400'
                  : 'bg-rose-50/80 border-rose-200 hover:bg-rose-100/70'
              }`}
            >
              <div className="flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
                <span className="text-lg font-extrabold font-mono tabular-nums text-slate-900">
                  {statusCounts.belum}
                </span>
              </div>
              <div className="text-[11px] font-semibold text-slate-700 mt-1">
                Belum Terealisasi (0%)
              </div>
            </button>

            <button
              type="button"
              onClick={() =>
                setSubStatusFilter(subStatusFilter === 'rendah' ? 'ALL' : 'rendah')
              }
              className={`text-left p-3 rounded-xl border transition-all ${
                subStatusFilter === 'rendah'
                  ? 'bg-amber-100 border-amber-400 ring-1 ring-amber-400'
                  : 'bg-amber-50/80 border-amber-200 hover:bg-amber-100/70'
              }`}
            >
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                <span className="text-lg font-extrabold font-mono tabular-nums text-slate-900">
                  {statusCounts.rendah}
                </span>
              </div>
              <div className="text-[11px] font-semibold text-slate-700 mt-1">
                Realisasi Rendah (&lt;{settings.ambangRealisasiBaik}%)
              </div>
            </button>

            <button
              type="button"
              onClick={() =>
                setSubStatusFilter(subStatusFilter === 'baik' ? 'ALL' : 'baik')
              }
              className={`text-left p-3 rounded-xl border transition-all ${
                subStatusFilter === 'baik'
                  ? 'bg-emerald-100 border-emerald-400 ring-1 ring-emerald-400'
                  : 'bg-emerald-50/80 border-emerald-200 hover:bg-emerald-100/70'
              }`}
            >
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span className="text-lg font-extrabold font-mono tabular-nums text-slate-900">
                  {statusCounts.baik}
                </span>
              </div>
              <div className="text-[11px] font-semibold text-slate-700 mt-1">
                Realisasi Baik (≥{settings.ambangRealisasiBaik}%)
              </div>
            </button>
          </div>

          {/* Search Input */}
          <div className="relative mb-3">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={subSearch}
              onChange={(e) => setSubSearch(e.target.value)}
              placeholder="Cari subkegiatan atau klik baris untuk rincian kode rekening..."
              className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <div className="overflow-x-auto max-h-[290px] border border-slate-200 rounded-xl">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="sticky top-0 bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                <tr>
                  <th className="py-2 px-2.5 text-center w-8">No</th>
                  <th className="py-2 px-2.5">Program / Subkegiatan</th>
                  <th className="py-2 px-2.5 text-right whitespace-nowrap">Pagu (Rp)</th>
                  <th className="py-2 px-2.5 text-right whitespace-nowrap">Realisasi (Rp)</th>
                  <th className="py-2 px-2.5 text-right whitespace-nowrap">%</th>
                  <th className="py-2 px-2.5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredSubkegiatan.slice(0, 12).map((sub, idx) => (
                  <tr
                    key={sub.kode}
                    onClick={() => setSelectedSub(sub)}
                    className="hover:bg-blue-50/50 cursor-pointer transition-colors"
                  >
                    <td className="py-2 px-2.5 text-center font-mono tabular-nums text-slate-500">
                      {idx + 1}
                    </td>
                    <td className="py-2 px-2.5 max-w-[210px]">
                      <div className="font-semibold text-slate-900 truncate" title={sub.nama}>
                        {sub.nama}
                      </div>
                      <div className="text-[10px] text-slate-500 truncate" title={sub.programNama}>
                        {sub.kode} · {sub.programNama}
                      </div>
                    </td>
                    <td className="py-2 px-2.5 text-right font-mono tabular-nums whitespace-nowrap">
                      {formatRupiah(sub.paguAktif)}
                    </td>
                    <td className="py-2 px-2.5 text-right font-mono tabular-nums font-semibold text-emerald-700 whitespace-nowrap">
                      {formatRupiah(sub.realisasi)}
                    </td>
                    <td className="py-2 px-2.5 text-right font-mono tabular-nums font-bold whitespace-nowrap">
                      {formatPersen(sub.persentase, 1)}
                    </td>
                    <td className="py-2 px-2.5 whitespace-nowrap">
                      <StatusBadge status={sub.status} compact />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Kanan: Detail Realisasi Berdasarkan Kegiatan (Horizontal Bar Chart) */}
        <section className="xl:col-span-6 bg-white rounded-2xl border border-slate-200 p-4 2xl:p-5 shadow-xs flex flex-col min-w-0">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 mb-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="p-1.5 rounded-lg bg-blue-50 text-[#1971f5] shrink-0">
                <BarChart2 className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <h2 className="text-sm sm:text-base font-bold text-slate-900 truncate">
                  Detail Realisasi Berdasarkan Kegiatan
                </h2>
                <p className="text-[11px] text-slate-500">
                  Target serapan: ≥{warningSummary.targetPersen}% ·{' '}
                  {warningSummary.totalPeringatan > 0 ? (
                    <span className="font-semibold text-amber-800">
                      {warningSummary.totalPeringatan} kegiatan di bawah target
                    </span>
                  ) : (
                    <span className="font-semibold text-emerald-700">
                      Semua kegiatan sesuai target
                    </span>
                  )}
                </p>
              </div>
            </div>

            <select
              aria-label="Filter Program Kegiatan"
              value={kegProgFilter}
              onChange={(e) => setKegProgFilter(e.target.value)}
              className="px-2.5 py-1.5 text-xs font-semibold rounded-lg border border-slate-200 bg-slate-50 text-slate-800 w-full sm:w-auto sm:max-w-[220px] truncate"
            >
              <option value="ALL">Semua Program (Top 6 Pagu)</option>
              {warningSummary.totalPeringatan > 0 && (
                <option value="BELOW_TARGET">
                  Di Bawah Target (&lt;{warningSummary.targetPersen}% · {warningSummary.totalPeringatan} Keg.)
                </option>
              )}
              {programs.map((p) => (
                <option key={p.kode} value={p.kode}>
                  {p.kode} — {p.nama}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center justify-center gap-5 text-xs font-medium text-slate-600 mb-2">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-[#1971f5]" aria-hidden="true" />
              <span>Anggaran</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-[#16a34a]" aria-hidden="true" />
              <span>Realisasi</span>
            </span>
          </div>

          <div className="flex-1 h-[280px] sm:h-[310px] xl:h-[330px] w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={filteredKegiatan}
                layout="vertical"
                margin={{ top: 6, right: 48, left: 4, bottom: 6 }}
                barGap={3}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                <XAxis
                  type="number"
                  tickFormatter={(v) => formatMiliarShort(Number(v))}
                  tick={{ fontSize: 10, fill: '#64748b' }}
                  axisLine={{ stroke: '#cbd5e1' }}
                  tickLine={false}
                />
                <YAxis
                  type="category"
                  dataKey="namaPendek"
                  width={132}
                  tick={{ fontSize: 10, fill: '#334155', fontWeight: 500 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  formatter={(value) => formatRupiah(Number(value))}
                  labelFormatter={(_, payload) =>
                    payload?.[0]?.payload?.namaLengkap || ''
                  }
                  contentStyle={{
                    borderRadius: '10px',
                    border: '1px solid #e2e8f0',
                    fontSize: '12px',
                  }}
                />
                <Bar
                  dataKey="pagu"
                  name="Anggaran"
                  fill="#1971f5"
                  radius={[0, 4, 4, 0]}
                  barSize={12}
                >
                  <LabelList
                    dataKey="pagu"
                    position="right"
                    formatter={(v: unknown) => formatMiliarShort(Number(v))}
                    style={{ fontSize: '10px', fill: '#1e3a8a', fontWeight: 600 }}
                  />
                </Bar>
                <Bar
                  dataKey="realisasi"
                  name="Realisasi"
                  fill="#16a34a"
                  radius={[0, 4, 4, 0]}
                  barSize={12}
                >
                  <LabelList
                    dataKey="realisasi"
                    position="right"
                    formatter={(v: unknown) => formatMiliarShort(Number(v))}
                    style={{ fontSize: '10px', fill: '#15803d', fontWeight: 600 }}
                  />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      {/* 4. Baris Keempat: Ringkasan Status Realisasi (Kiri) + Riwayat Pembaruan Data (Kanan) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 2xl:gap-5">
        {/* Kiri: Ringkasan Status Realisasi */}
        <section className="xl:col-span-5 bg-white rounded-2xl border border-slate-200 p-4 2xl:p-5 shadow-xs flex flex-col justify-between min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3.5">
            <div className="flex items-center gap-2 min-w-0">
              <div className="p-1.5 rounded-lg bg-blue-50 text-[#1971f5] shrink-0">
                <PieChartIcon className="w-4 h-4" />
              </div>
              <h2 className="text-sm sm:text-base font-bold text-slate-900 truncate">
                Ringkasan Status Realisasi
              </h2>
            </div>

            <div className="flex items-center gap-2 text-[11px] text-slate-500">
              <span>{formatTanggalWaktu(snapshot.tanggalDiperbarui)}</span>
              <button
                type="button"
                onClick={() => onNavigate('monitoring-subkegiatan')}
                className="p-1 rounded-md text-blue-700 hover:bg-blue-50"
                title="Buka halaman Monitoring Subkegiatan"
                aria-label="Buka halaman Monitoring Subkegiatan"
              >
                <RefreshCw className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-2 gap-2.5 2xl:gap-3">
            <div className="p-3 2xl:p-3.5 rounded-xl bg-emerald-50/85 border border-emerald-200">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                <span className="text-lg 2xl:text-xl font-extrabold font-mono tabular-nums text-slate-900">
                  {statusCounts.baik}
                </span>
              </div>
              <div className="mt-1.5 text-xs font-bold text-emerald-800">Baik</div>
              <div className="text-[11px] text-emerald-700">
                (≥{settings.ambangRealisasiBaik}%)
              </div>
            </div>

            <div className="p-3 2xl:p-3.5 rounded-xl bg-amber-50/85 border border-amber-200">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0" />
                <span className="text-lg 2xl:text-xl font-extrabold font-mono tabular-nums text-slate-900">
                  {statusCounts.rendah}
                </span>
              </div>
              <div className="mt-1.5 text-xs font-bold text-amber-800">
                Realisasi Rendah
              </div>
              <div className="text-[11px] text-amber-700">
                (&gt;0% – &lt;{settings.ambangRealisasiBaik}%)
              </div>
            </div>

            <div className="p-3 2xl:p-3.5 rounded-xl bg-rose-50/85 border border-rose-200">
              <div className="flex items-center gap-2">
                <AlertCircle className="w-5 h-5 text-red-600 shrink-0" />
                <span className="text-lg 2xl:text-xl font-extrabold font-mono tabular-nums text-slate-900">
                  {statusCounts.belum}
                </span>
              </div>
              <div className="mt-1.5 text-xs font-bold text-red-800">
                Belum Terealisasi
              </div>
              <div className="text-[11px] text-red-700">(0%)</div>
            </div>

            <div className="p-3 2xl:p-3.5 rounded-xl bg-blue-50/85 border border-blue-200">
              <div className="flex items-center gap-2">
                <Info className="w-5 h-5 text-[#1971f5] shrink-0" />
                <span className="text-lg 2xl:text-xl font-extrabold font-mono tabular-nums text-slate-900">
                  {statusCounts.total}
                </span>
              </div>
              <div className="mt-1.5 text-xs font-bold text-blue-900">
                Total Subkegiatan
              </div>
              <div className="text-[11px] text-blue-700">
                {globals.jumlahKegiatan} Kegiatan
              </div>
            </div>
          </div>
        </section>

        {/* Kanan: Riwayat Pembaruan Data */}
        <section className="xl:col-span-7 bg-white rounded-2xl border border-slate-200 p-4 2xl:p-5 shadow-xs flex flex-col min-w-0">
          <div className="flex items-center justify-between gap-2 mb-3.5">
            <div className="flex items-center gap-2 min-w-0">
              <div className="p-1.5 rounded-lg bg-blue-50 text-[#1971f5] shrink-0">
                <Clock className="w-4 h-4" />
              </div>
              <h2 className="text-sm sm:text-base font-bold text-slate-900 truncate">
                Riwayat Pembaruan Data
              </h2>
            </div>

            {user.role === 'admin' && (
              <button
                type="button"
                onClick={() => onNavigate('riwayat-pembaruan')}
                className="inline-flex items-center gap-1 text-xs font-bold text-[#1971f5] hover:text-blue-800 whitespace-nowrap shrink-0"
              >
                <span>Lihat Detail</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="overflow-x-auto border border-slate-200 rounded-xl flex-1">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                  <th className="py-2.5 px-3 text-center w-8">No</th>
                  <th className="py-2.5 px-3 whitespace-nowrap">Tanggal &amp; Waktu</th>
                  <th className="py-2.5 px-3">File Kertas Kerja</th>
                  <th className="py-2.5 px-3 text-center">Tahun</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-3">Pengguna</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {importHistory.slice(0, 5).map((entry, idx) => (
                  <tr key={entry.id} className="hover:bg-slate-50/70">
                    <td className="py-2.5 px-3 text-center font-mono tabular-nums text-slate-500">
                      {idx + 1}
                    </td>
                    <td className="py-2.5 px-3 font-mono tabular-nums text-slate-600 whitespace-nowrap">
                      {formatTanggalWaktu(entry.tanggalImpor)}
                    </td>
                    <td className="py-2.5 px-3 font-medium text-slate-900 max-w-[200px] truncate" title={entry.namaFile}>
                      {entry.namaFile}
                    </td>
                    <td className="py-2.5 px-3 text-center font-mono tabular-nums">
                      {entry.tahunAnggaran}
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                        Berhasil ({entry.jumlahBarisValid})
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-slate-700 truncate max-w-[140px]">
                      {entry.olehNama}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      {/* 5. Tabel Rekapitulasi Resmi 4 Program (Pagu, Realisasi, Sisa, Persentase) */}
      <section className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
        <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Rekapitulasi Anggaran dan Realisasi per Program Resmi
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Nomenklatur program sesuai kertas kerja pengesahan keuangan BAPPERIDA Kabupaten Nagekeo
            </p>
          </div>
          <span className="text-xs font-mono font-semibold text-slate-600">
            {getPhaseLabel(phase)} · TA {snapshot.tahunAnggaran}
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs sm:text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <th className="py-3 px-4 whitespace-nowrap">Kode</th>
                <th className="py-3 px-4">Nama Program</th>
                <th className="py-3 px-4 text-right whitespace-nowrap">Pagu Anggaran</th>
                <th className="py-3 px-4 text-right whitespace-nowrap">Realisasi SPJ</th>
                <th className="py-3 px-4 text-right whitespace-nowrap">Sisa Anggaran</th>
                <th className="py-3 px-4 text-right whitespace-nowrap">Persentase</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {programs.map((prog, index) => (
                <tr key={prog.kode} className="hover:bg-slate-50/80 transition-colors">
                  <td className="py-3 px-4 font-mono text-xs font-semibold text-blue-900 whitespace-nowrap">
                    {prog.kode}
                  </td>
                  <td className="py-3 px-4">
                    <div className="flex items-start gap-2.5">
                      <span
                        className="w-2.5 h-2.5 rounded-xs shrink-0 mt-1.5"
                        style={{
                          backgroundColor:
                            PROGRAM_COLORS[index % PROGRAM_COLORS.length],
                        }}
                        aria-hidden="true"
                      />
                      <div>
                        <div className="font-semibold text-slate-900 text-xs sm:text-sm">
                          {prog.nama}
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5">
                          {prog.jumlahKegiatan} Kegiatan · {prog.jumlahSubkegiatan} Subkegiatan · {prog.jumlahRekening} Rekening
                        </div>
                      </div>
                    </div>
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-900 font-medium whitespace-nowrap">
                    {formatRupiah(prog.paguAktif)}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-emerald-700 font-semibold whitespace-nowrap">
                    {formatRupiah(prog.realisasi)}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-amber-700 whitespace-nowrap">
                    {formatRupiah(prog.sisa)}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums font-bold text-slate-900 whitespace-nowrap">
                    {formatPersen(prog.persentase)}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="bg-slate-50 border-t border-slate-200 font-bold text-slate-900">
                <td className="py-3 px-4 text-xs" colSpan={2}>
                  TOTAL KESELURUHAN
                </td>
                <td className="py-3 px-4 text-right font-mono tabular-nums whitespace-nowrap">
                  {formatRupiah(globals.paguAktif)}
                </td>
                <td className="py-3 px-4 text-right font-mono tabular-nums text-emerald-700 whitespace-nowrap">
                  {formatRupiah(globals.realisasi)}
                </td>
                <td className="py-3 px-4 text-right font-mono tabular-nums text-amber-700 whitespace-nowrap">
                  {formatRupiah(globals.sisa)}
                </td>
                <td className="py-3 px-4 text-right font-mono tabular-nums text-blue-900 whitespace-nowrap">
                  {formatPersen(globals.persentase)}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </section>

      {/* Informasi Transparan Mode Penyimpanan */}
      <StorageNoticeBanner
        settings={settings}
        isSyncing={isSyncing}
        onSyncNow={onSyncNow}
        onNavigate={onNavigate}
      />

      <SubkegiatanDetailModal
        subkegiatan={selectedSub}
        phase={phase}
        onClose={() => setSelectedSub(null)}
      />
    </div>
  );
}

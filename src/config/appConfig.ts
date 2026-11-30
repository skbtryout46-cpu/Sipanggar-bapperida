import { AppSettings, NavPageId, UserAccount } from '../types/budget';

export const INSTITUTION_INFO = {
  appName: 'SIPANGGAR',
  appFullName: 'Sistem Informasi Pemantauan Anggaran dan Realisasi Keuangan',
  agencyName: 'BAPPERIDA Kabupaten Nagekeo',
  agencyFullName:
    'Badan Perencanaan Pembangunan, Riset dan Inovasi Daerah Kabupaten Nagekeo',
  location: 'Mbay, Kabupaten Nagekeo, Nusa Tenggara Timur',
};

/**
 * Nama 4 Program resmi WAJIB sesuai kertas kerja pengesahan keuangan Excel.
 * Tidak boleh disingkat, diganti, atau ditambah program baru di luar data impor.
 */
export const OFFICIAL_PROGRAM_NAMES: Record<string, string> = {
  '5 01 01': 'PROGRAM PENUNJANG URUSAN PEMERINTAHAN DAERAH KABUPATEN/KOTA',
  '5 01 02': 'PROGRAM PERENCANAAN, PENGENDALIAN DAN EVALUASI PEMBANGUNAN DAERAH',
  '5 01 03': 'PROGRAM KOORDINASI DAN SINKRONISASI PERENCANAAN PEMBANGUNAN DAERAH',
  '5 05 02': 'PROGRAM PENELITIAN DAN PENGEMBANGAN DAERAH',
};

export const OFFICIAL_PROGRAM_ORDER = [
  '5 01 01',
  '5 01 02',
  '5 01 03',
  '5 05 02',
];

export const PERIODE_OPTIONS = [
  { id: 'TW4-DES', label: 'Triwulan IV (s.d. Desember)', bulan: 12, triwulan: 'TW4' as const },
  { id: 'TW3-SEP', label: 'Triwulan III (s.d. September)', bulan: 9, triwulan: 'TW3' as const },
  { id: 'TW2-JUN', label: 'Triwulan II (s.d. Juni)', bulan: 6, triwulan: 'TW2' as const },
  { id: 'TW1-MAR', label: 'Triwulan I (s.d. Maret)', bulan: 3, triwulan: 'TW1' as const },
];

export interface SidebarNavItem {
  id: NavPageId;
  label: string;
  description: string;
  adminOnly?: boolean;
  hidden?: boolean;
}

export const SIDEBAR_NAV_ITEMS: SidebarNavItem[] = [
  {
    id: 'dashboard',
    label: 'Dashboard',
    description: 'Ringkasan eksekutif anggaran dan realisasi',
  },
  {
    id: 'data-anggaran',
    label: 'Data Anggaran',
    description: 'Rincian pagu Induk, Pergeseran 2, dan Perubahan',
    hidden: true,
  },
  {
    id: 'realisasi-keuangan',
    label: 'Realisasi Keuangan',
    description: 'Realisasi SPJ, sumber dana, dan rekonsiliasi kas',
    hidden: true,
  },
  {
    id: 'monitoring-triwulan',
    label: 'Monitoring Triwulan',
    description: 'Evaluasi serapan per triwulan (non-kumulatif)',
    hidden: true,
  },
  {
    id: 'monitoring-subkegiatan',
    label: 'Monitoring Subkegiatan',
    description: 'Status penyerapan dan rincian kode rekening',
  },
  {
    id: 'master-data',
    label: 'Master Data',
    description: 'Referensi program, kegiatan, rekening, dan sumber dana',
  },
  {
    id: 'import-excel',
    label: 'Import Data Excel',
    description: 'Unggah dan validasi kertas kerja Excel terbaru',
    adminOnly: true,
  },
  {
    id: 'laporan',
    label: 'Laporan',
    description: 'Ekspor laporan Excel (.xlsx) dan PDF siap cetak',
    hidden: true,
  },
  {
    id: 'riwayat-pembaruan',
    label: 'Riwayat Pembaruan',
    description: 'Log impor kertas kerja dan komparasi data',
    adminOnly: true,
  },
  {
    id: 'pengaturan',
    label: 'Pengaturan',
    description: 'Ambang status, fase anggaran, dan integrasi backend',
  },
];

const ENV_GSHEET_URL =
  (import.meta.env.VITE_GOOGLE_SHEET_URL as string | undefined)?.trim() || '';
const ENV_APPS_SCRIPT_URL =
  (import.meta.env.VITE_APPS_SCRIPT_URL as string | undefined)?.trim() || '';

export const DEFAULT_APP_SETTINGS: AppSettings = {
  ambangRealisasiBaik: 75,
  ambangRealisasiRendahMax: 75,
  faseAnggaranAktif: 'perubahan',
  namaInstansi: INSTITUTION_INFO.agencyFullName,
  kabupaten: 'Kabupaten Nagekeo',
  kepalaBadanNama: 'HILDEGARDIS M. KASI, S.IP., MPA',
  kepalaBadanNip: '197607152003122012',
  storageMode: ENV_APPS_SCRIPT_URL
    ? 'apps_script'
    : ENV_GSHEET_URL
      ? 'google_sheet_csv'
      : 'browser_local',
  remoteEndpointUrl: ENV_APPS_SCRIPT_URL || ENV_GSHEET_URL,
  remoteApiToken: '',
  lastSyncedAt: null,
};

export const PREDEFINED_USERS: Array<UserAccount & { passwordDemo: string }> = [
  {
    id: 'usr-admin',
    username: 'keuangan.bapperida',
    passwordDemo: 'bapperida2025',
    namaLengkap: 'Ernesta Bay Wea, SE',
    jabatan: 'Bendahara Pengeluaran / Pengelola Keuangan',
    nip: '198405122010011014',
    role: 'admin',
    roleLabel: 'Admin Keuangan (Akses Penuh)',
  },
  {
    id: 'usr-pimpinan',
    username: 'kaban.bapperida',
    passwordDemo: 'pimpinan2025',
    namaLengkap: 'HILDEGARDIS M. KASI, S.IP., MPA',
    jabatan: 'Kepala BAPPERIDA / Pengguna Anggaran',
    nip: '197607152003122012',
    role: 'pimpinan',
    roleLabel: 'Pimpinan (Mode Pantau)',
  },
];

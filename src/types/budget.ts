export type UserRole = 'admin' | 'pimpinan';

export interface UserAccount {
  id: string;
  username: string;
  namaLengkap: string;
  jabatan: string;
  nip: string;
  role: UserRole;
  roleLabel: string;
}

export type BudgetPhase = 'induk' | 'pergeseran2' | 'perubahan';

export type RealizationStatus = 'belum' | 'rendah' | 'baik';

export type NavPageId =
  | 'dashboard'
  | 'data-anggaran'
  | 'realisasi-keuangan'
  | 'monitoring-triwulan'
  | 'monitoring-subkegiatan'
  | 'master-data'
  | 'import-excel'
  | 'laporan'
  | 'riwayat-pembaruan'
  | 'pengaturan';

export interface RekeningItem {
  id: string;
  programKode: string;
  programNama: string;
  kegiatanKode: string;
  kegiatanNama: string;
  subKegiatanKode: string;
  subKegiatanNama: string;
  kategoriKode: string;
  kategoriNama: string;
  subKategoriKode: string;
  subKategoriNama: string;
  rekeningKode: string;
  uraian: string;
  sumberDana: string;
  anggaranInduk: number;
  anggaranPergeseran2: number;
  anggaranPerubahan: number;
  realisasiSpj: number;
}

export interface QuarterlySnapshotEntry {
  triwulan: 'TW1' | 'TW2' | 'TW3' | 'TW4';
  label: string;
  rentangBulan: string;
  paguTarget: number;
  realisasiBulanBerjalan: number | null;
  realisasiKumulatif: number | null;
  tervalidasi: boolean;
  catatan?: string;
}

export interface CashReconciliation {
  penerimaanSp2d: number;
  pajakPpn: number;
  pajakPph21: number;
  pajakPph22: number;
  pajakPph23: number;
  lainLainCatering: number;
  cpPenerimaan: number;
  jumlahPenerimaan: number;
  pengeluaranSpj: number;
  penyetoranPpn: number;
  penyetoranPph21: number;
  penyetoranPph22: number;
  penyetoranPph23: number;
  penyetoranCatering: number;
  cpPengeluaran: number;
  uyhd: number;
  jumlahPengeluaran: number;
  saldoKas: number;
  penggunaAnggaranNama: string;
  penggunaAnggaranNip: string;
}

export interface BudgetSnapshot {
  id: string;
  tahunAnggaran: number;
  periodeLabel: string;
  bulanPelaporan: number; // 1..12
  triwulan: 'TW1' | 'TW2' | 'TW3' | 'TW4';
  sumberBerkas: string;
  tanggalDiperbarui: string;
  diperbaruiOleh: string;
  catatan: string;
  items: RekeningItem[];
  quarterlyData: QuarterlySnapshotEntry[];
  quarterlyHistorisLengkap: boolean;
  cashReconciliation?: CashReconciliation;
}

export interface ProgramSummary {
  kode: string;
  nama: string;
  anggaranInduk: number;
  anggaranPergeseran2: number;
  anggaranPerubahan: number;
  paguAktif: number;
  realisasi: number;
  sisa: number;
  persentase: number;
  jumlahKegiatan: number;
  jumlahSubkegiatan: number;
  jumlahRekening: number;
}

export interface KegiatanSummary {
  kode: string;
  nama: string;
  programKode: string;
  programNama: string;
  anggaranInduk: number;
  anggaranPergeseran2: number;
  anggaranPerubahan: number;
  paguAktif: number;
  realisasi: number;
  sisa: number;
  persentase: number;
  jumlahSubkegiatan: number;
  status: RealizationStatus;
}

export interface KegiatanWarningItem extends KegiatanSummary {
  targetPersen: number;
  targetNominal: number;
  kekuranganTargetNominal: number;
  selisihPersenTarget: number;
  subkegiatanBermasalah: number;
  tingkatPeringatan: 'kritis' | 'peringatan';
}

export interface KegiatanWarningSummary {
  targetPersen: number;
  totalKegiatanAktif: number;
  totalSesuaiTarget: number;
  belumCount: number;
  rendahCount: number;
  totalPeringatan: number;
  totalKekuranganTargetNominal: number;
  warnings: KegiatanWarningItem[];
}

export interface SubkegiatanSummary {
  kode: string;
  nama: string;
  kegiatanKode: string;
  kegiatanNama: string;
  programKode: string;
  programNama: string;
  anggaranInduk: number;
  anggaranPergeseran2: number;
  anggaranPerubahan: number;
  paguAktif: number;
  realisasi: number;
  sisa: number;
  persentase: number;
  status: RealizationStatus;
  rekeningItems: RekeningItem[];
}

export interface SnapshotDiffSummary {
  itemBaru: number;
  itemBerubah: number;
  itemTidakBerubah: number;
  itemHilang: number;
  selisihPagu: number;
  selisihRealisasi: number;
  detailPerubahan: Array<{
    key: string;
    uraian: string;
    subKegiatanNama: string;
    statusPerubahan: 'baru' | 'berubah' | 'hilang';
    paguLama: number;
    paguBaru: number;
    realisasiLama: number;
    realisasiBaru: number;
  }>;
}

export interface ImportHistoryEntry {
  id: string;
  snapshotId: string;
  namaFile: string;
  ukuranFileBytes: number;
  tahunAnggaran: number;
  periodeLabel: string;
  tanggalImpor: string;
  olehNama: string;
  olehJabatan: string;
  jumlahBarisValid: number;
  jumlahPeringatan: number;
  totalPagu: number;
  totalRealisasi: number;
  diff: SnapshotDiffSummary;
  catatan: string;
}

export interface AppSettings {
  ambangRealisasiBaik: number; // default 75 (%)
  ambangRealisasiRendahMax: number; // < 75 (%)
  faseAnggaranAktif: BudgetPhase;
  namaInstansi: string;
  kabupaten: string;
  kepalaBadanNama: string;
  kepalaBadanNip: string;
  storageMode: 'browser_local' | 'apps_script' | 'rest_api';
  remoteEndpointUrl: string;
  remoteApiToken: string;
  hasRemoteApiToken?: boolean;
  remoteApiTokenMasked?: string;
  lastSyncedAt: string | null;
}

export interface StorageStatusInfo {
  isPermanentCloud: boolean;
  mode: AppSettings['storageMode'];
  label: string;
  detail: string;
}

export interface ParsedExcelRowResult {
  items: RekeningItem[];
  warnings: string[];
  errors: string[];
  detectedFormat: 'lpj_hierarki' | 'tabular_sipanggar';
  sheetName: string;
  totalRawRows: number;
}

export type AuditStatus = 'berhasil' | 'gagal' | 'ditolak';

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  userId: string;
  username: string;
  namaLengkap: string;
  role: UserRole | 'anonim';
  action: string;
  target: string;
  status: AuditStatus;
  ipAddress: string;
  detail: string;
}

export interface BackupRecordMeta {
  id: string;
  createdAt: string;
  trigger: 'otomatis_berkala' | 'pra_perubahan' | 'manual';
  createdBy: string;
  snapshotCount: number;
  activeSnapshotId: string;
  tahunAnggaran: number;
  checksumSha256: string;
  sizeBytes: number;
  note: string;
}

export interface AuthDirectoryAccount {
  id: string;
  username: string;
  namaLengkap: string;
  jabatan: string;
  role: UserRole;
  roleLabel: string;
}

export interface AuthStatusResponse {
  needsSetup: boolean;
  uninitializedUsernames: string[];
  idleTimeoutMs: number;
  accounts: AuthDirectoryAccount[];
}

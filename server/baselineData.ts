import type {
  BudgetSnapshot,
  CashReconciliation,
  ImportHistoryEntry,
  RekeningItem,
} from '../src/types/budget.ts';
import { OFFICIAL_PROGRAM_NAMES } from '../src/config/appConfig.ts';

type CompactRow = [
  kegKode: string,
  kegNama: string,
  subKode: string,
  subNama: string,
  rekKode: string,
  uraian: string,
  sumberDana: string,
  induk: number,
  perg2: number,
  perub: number,
  spj: number,
];

function normalizeSumberDana(raw: string): string {
  const s = raw.trim();
  if (!s || s === '-') return 'Tanpa Keterangan';
  if (/p.*h.*m.*t.*n/i.test(s)) return 'Penghematan Belanja';
  return s;
}

function getKategoriFromRekening(rekKode: string): {
  kategoriKode: string;
  kategoriNama: string;
  subKategoriKode: string;
  subKategoriNama: string;
} {
  const parts = rekKode.trim().split(/\s+/);
  const subKategoriKode = parts.slice(0, 4).join(' ');
  const kategoriKode = parts.slice(0, 3).join(' ');

  if (kategoriKode === '5 1 01') {
    const subMap: Record<string, string> = {
      '5 1 01 01': 'Belanja Gaji dan Tunjangan ASN',
      '5 1 01 02': 'Belanja Tambahan Penghasilan ASN',
      '5 1 01 03': 'Tambahan Penghasilan Berdasarkan Pertimbangan Objektif Lainnya ASN',
    };
    return {
      kategoriKode,
      kategoriNama: 'Belanja Pegawai',
      subKategoriKode,
      subKategoriNama: subMap[subKategoriKode] || 'Belanja Pegawai Lainnya',
    };
  }

  if (subKategoriKode === '5 1 02 10' || subKategoriKode === '5 1 02 02' && parts[4] === '01' && (parts[5] === '0003')) {
    return {
      kategoriKode: '5 2 02',
      kategoriNama: 'Belanja Modal Peralatan dan Mesin',
      subKategoriKode,
      subKategoriNama: 'Belanja Modal Peralatan Komputer & Mesin',
    };
  }

  const subMap: Record<string, string> = {
    '5 1 02 01': 'Belanja Barang Pakai Habis',
    '5 1 02 02': 'Belanja Jasa',
    '5 1 02 03': 'Belanja Pemeliharaan',
    '5 1 02 04': 'Belanja Perjalanan Dinas',
  };

  return {
    kategoriKode: '5 1 02',
    kategoriNama: 'Belanja Barang dan Jasa',
    subKategoriKode,
    subKategoriNama: subMap[subKategoriKode] || 'Belanja Barang dan Jasa Lainnya',
  };
}

function buildItems(
  programKode: string,
  rows: CompactRow[],
): RekeningItem[] {
  const programNama = OFFICIAL_PROGRAM_NAMES[programKode];
  return rows.map((row, index) => {
    const [
      kegiatanKode,
      kegiatanNama,
      subKegiatanKode,
      subKegiatanNama,
      rekeningKode,
      uraian,
      sumberDana,
      anggaranInduk,
      anggaranPergeseran2,
      anggaranPerubahan,
      realisasiSpj,
    ] = row;
    const kat = getKategoriFromRekening(rekeningKode);
    return {
      id: `${programKode.replace(/\s+/g, '')}-${index + 1}-${subKegiatanKode.replace(/\s+/g, '')}-${rekeningKode.replace(/\s+/g, '')}`,
      programKode,
      programNama,
      kegiatanKode,
      kegiatanNama,
      subKegiatanKode,
      subKegiatanNama,
      kategoriKode: kat.kategoriKode,
      kategoriNama: kat.kategoriNama,
      subKategoriKode: kat.subKategoriKode,
      subKategoriNama: kat.subKategoriNama,
      rekeningKode,
      uraian,
      sumberDana: normalizeSumberDana(sumberDana),
      anggaranInduk,
      anggaranPergeseran2,
      anggaranPerubahan,
      realisasiSpj,
    };
  });
}

// Program 5 01 01 — PROGRAM PENUNJANG URUSAN PEMERINTAHAN DAERAH KABUPATEN/KOTA
const P1_ROWS: CompactRow[] = [
  // Kegiatan 5 01 01 2 01
  ['5 01 01 2 01', 'KEGIATAN PERENCANAAN, PENGANGGARAN, DAN EVALUASI KINERJA PERANGKAT DAERAH', '5 01 01 2 01 01', 'Penyusunan Dokumen Perencanaan Perangkat Daerah', '5 1 02 01 01 0024', 'Alat Tulis Kantor', 'DBH', 860950, 860950, 860950, 0],
  ['5 01 01 2 01', 'KEGIATAN PERENCANAAN, PENGANGGARAN, DAN EVALUASI KINERJA PERANGKAT DAERAH', '5 01 01 2 01 01', 'Penyusunan Dokumen Perencanaan Perangkat Daerah', '5 1 02 01 01 0025', 'Kertas dan cover', 'DBH', 933175, 933175, 933175, 933175],
  ['5 01 01 2 01', 'KEGIATAN PERENCANAAN, PENGANGGARAN, DAN EVALUASI KINERJA PERANGKAT DAERAH', '5 01 01 2 01 01', 'Penyusunan Dokumen Perencanaan Perangkat Daerah', '5 1 02 01 01 0026', 'Bahan cetak', 'DBH', 1700000, 1700000, 1700000, 1700000],
  ['5 01 01 2 01', 'KEGIATAN PERENCANAAN, PENGANGGARAN, DAN EVALUASI KINERJA PERANGKAT DAERAH', '5 01 01 2 01 01', 'Penyusunan Dokumen Perencanaan Perangkat Daerah', '5 1 02 01 01 0029', 'Bahan Komputer', 'DBH', 1689000, 1689000, 1689000, 1689000],
  ['5 01 01 2 01', 'KEGIATAN PERENCANAAN, PENGANGGARAN, DAN EVALUASI KINERJA PERANGKAT DAERAH', '5 01 01 2 01 01', 'Penyusunan Dokumen Perencanaan Perangkat Daerah', '5 1 02 02 01 0071', 'Belanja Lembur', 'DBH', 6300000, 6300000, 9810000, 9804000],
  ['5 01 01 2 01', 'KEGIATAN PERENCANAAN, PENGANGGARAN, DAN EVALUASI KINERJA PERANGKAT DAERAH', '5 01 01 2 01 01', 'Penyusunan Dokumen Perencanaan Perangkat Daerah', '5 1 02 02 01 0071', 'Belanja Lembur', 'DAU', 0, 0, 9990000, 4152000],

  ['5 01 01 2 01', 'KEGIATAN PERENCANAAN, PENGANGGARAN, DAN EVALUASI KINERJA PERANGKAT DAERAH', '5 01 01 2 01 02', 'Koordinasi dan Penyusunan Dokumen RKA-SKPD', '5 1 02 01 01 0025', 'Kertas dan cover', 'DBH', 727075, 727075, 727075, 727075],
  ['5 01 01 2 01', 'KEGIATAN PERENCANAAN, PENGANGGARAN, DAN EVALUASI KINERJA PERANGKAT DAERAH', '5 01 01 2 01 02', 'Koordinasi dan Penyusunan Dokumen RKA-SKPD', '5 1 02 01 01 0026', 'Bahan cetak', 'DBH', 7477875, 7477875, 5000000, 4900000],
  ['5 01 01 2 01', 'KEGIATAN PERENCANAAN, PENGANGGARAN, DAN EVALUASI KINERJA PERANGKAT DAERAH', '5 01 01 2 01 02', 'Koordinasi dan Penyusunan Dokumen RKA-SKPD', '5 1 02 02 01 0071', 'Belanja Lembur', 'PD', 9900000, 9900000, 9900000, 9894000],

  ['5 01 01 2 01', 'KEGIATAN PERENCANAAN, PENGANGGARAN, DAN EVALUASI KINERJA PERANGKAT DAERAH', '5 01 01 2 01 06', 'Koordinasi dan Penyusunan Laporan Capaian Kinerja dan Ikhtisar Realisasi Kinerja SKPD', '5 1 02 01 01 0024', 'Alat Tulis Kantor', '-', 630164, 0, 0, 0],
  ['5 01 01 2 01', 'KEGIATAN PERENCANAAN, PENGANGGARAN, DAN EVALUASI KINERJA PERANGKAT DAERAH', '5 01 01 2 01 06', 'Koordinasi dan Penyusunan Laporan Capaian Kinerja dan Ikhtisar Realisasi Kinerja SKPD', '5 1 02 01 01 0026', 'Bahan cetak', 'DBH', 277125, 277125, 277125, 277125],
  ['5 01 01 2 01', 'KEGIATAN PERENCANAAN, PENGANGGARAN, DAN EVALUASI KINERJA PERANGKAT DAERAH', '5 01 01 2 01 06', 'Koordinasi dan Penyusunan Laporan Capaian Kinerja dan Ikhtisar Realisasi Kinerja SKPD', '5 1 02 01 01 0026', 'Bahan cetak', 'PD', 1183633, 1183375, 1183375, 1183375],
  ['5 01 01 2 01', 'KEGIATAN PERENCANAAN, PENGANGGARAN, DAN EVALUASI KINERJA PERANGKAT DAERAH', '5 01 01 2 01 06', 'Koordinasi dan Penyusunan Laporan Capaian Kinerja dan Ikhtisar Realisasi Kinerja SKPD', '5 1 02 02 01 0071', 'Belanja Lembur', 'PD', 8280000, 3996000, 3996000, 3990000],

  ['5 01 01 2 01', 'KEGIATAN PERENCANAAN, PENGANGGARAN, DAN EVALUASI KINERJA PERANGKAT DAERAH', '5 01 01 2 01 07', 'Evaluasi Kinerja Perangkat Daerah', '5 1 02 01 01 0024', 'Alat Tulis Kantor', 'DAU', 645070, 645070, 645070, 0],

  // Kegiatan 5 01 01 2 02
  ['5 01 01 2 02', 'KEGIATAN ADMINISTRASI KEUANGAN PERANGKAT DAERAH', '5 01 01 2 02 01', 'Penyediaan Gaji dan Tunjangan ASN', '5 1 01 01 01 0001', 'Belanja Gaji Pokok PNS', 'DAU', 1689261000, 1660159052, 1584719110, 1471674540],
  ['5 01 01 2 02', 'KEGIATAN ADMINISTRASI KEUANGAN PERANGKAT DAERAH', '5 01 01 2 02 01', 'Penyediaan Gaji dan Tunjangan ASN', '5 1 01 01 01 0002', 'Belanja Gaji Pokok PPPK', 'DAU', 219928000, 219928000, 219536781, 200642491],
  ['5 01 01 2 02', 'KEGIATAN ADMINISTRASI KEUANGAN PERANGKAT DAERAH', '5 01 01 2 02 01', 'Penyediaan Gaji dan Tunjangan ASN', '5 1 01 01 02 0001', 'Tunjangan Keluarga PNS', 'DAU', 105119000, 105119000, 99117830, 93246934],
  ['5 01 01 2 02', 'KEGIATAN ADMINISTRASI KEUANGAN PERANGKAT DAERAH', '5 01 01 2 02 01', 'Penyediaan Gaji dan Tunjangan ASN', '5 1 01 01 02 0002', 'Tunjangan Keluarga PPPK', 'DAU', 11034000, 11034000, 11171106, 10212960],
  ['5 01 01 2 02', 'KEGIATAN ADMINISTRASI KEUANGAN PERANGKAT DAERAH', '5 01 01 2 02 01', 'Penyediaan Gaji dan Tunjangan ASN', '5 1 01 01 03 0001', 'Tunjangan Jabatan PNS', 'DAU', 68019000, 94710000, 94075280, 84940000],
  ['5 01 01 2 02', 'KEGIATAN ADMINISTRASI KEUANGAN PERANGKAT DAERAH', '5 01 01 2 02 01', 'Penyediaan Gaji dan Tunjangan ASN', '5 1 01 01 04 0001', 'Tunjangan Fungsional PNS', 'DAU', 138478000, 139300000, 113832250, 107450000],
  ['5 01 01 2 02', 'KEGIATAN ADMINISTRASI KEUANGAN PERANGKAT DAERAH', '5 01 01 2 02 01', 'Penyediaan Gaji dan Tunjangan ASN', '5 1 01 01 04 0002', 'Tunjangan Fungsional PPPK', 'DAU', 30996000, 30996000, 30693600, 28080000],
  ['5 01 01 2 02', 'KEGIATAN ADMINISTRASI KEUANGAN PERANGKAT DAERAH', '5 01 01 2 02 01', 'Penyediaan Gaji dan Tunjangan ASN', '5 1 01 01 05 0001', 'Tunjangan Fungsional Umum PNS', 'DAU', 69024000, 69024000, 55205850, 51245000],
  ['5 01 01 2 02', 'KEGIATAN ADMINISTRASI KEUANGAN PERANGKAT DAERAH', '5 01 01 2 02 01', 'Penyediaan Gaji dan Tunjangan ASN', '5 1 01 01 05 0002', 'Tunjangan Fungsional Umum PPPK', 'DAU', 2583000, 2583000, 2390330, 2175000],
  ['5 01 01 2 02', 'KEGIATAN ADMINISTRASI KEUANGAN PERANGKAT DAERAH', '5 01 01 2 02 01', 'Penyediaan Gaji dan Tunjangan ASN', '5 1 01 01 06 0001', 'Tunjangan Beras PNS', 'DAU', 82099000, 82099000, 76814080, 71406120],
  ['5 01 01 2 02', 'KEGIATAN ADMINISTRASI KEUANGAN PERANGKAT DAERAH', '5 01 01 2 02 01', 'Penyediaan Gaji dan Tunjangan ASN', '5 1 01 01 06 0002', 'Tunjangan Beras PPPK', 'DAU', 9354000, 9354000, 9194415, 8696435],
  ['5 01 01 2 02', 'KEGIATAN ADMINISTRASI KEUANGAN PERANGKAT DAERAH', '5 01 01 2 02 01', 'Penyediaan Gaji dan Tunjangan ASN', '5 1 01 01 07 0001', 'Tunjangan PPh/Tunjangan Khusus PNS', 'DAU', 3945000, 5533948, 12466632, 4504715],
  ['5 01 01 2 02', 'KEGIATAN ADMINISTRASI KEUANGAN PERANGKAT DAERAH', '5 01 01 2 02 01', 'Penyediaan Gaji dan Tunjangan ASN', '5 1 01 01 07 0002', 'Tunjangan PPh/Tunjangan Khusus PPPK', 'DAU', 0, 0, 285000, 0],
  ['5 01 01 2 02', 'KEGIATAN ADMINISTRASI KEUANGAN PERANGKAT DAERAH', '5 01 01 2 02 01', 'Penyediaan Gaji dan Tunjangan ASN', '5 1 01 01 08 0001', 'Tunjangan Pembulatan Gaji PNS', 'DAU', 22000, 22000, 19924, 18219],
  ['5 01 01 2 02', 'KEGIATAN ADMINISTRASI KEUANGAN PERANGKAT DAERAH', '5 01 01 2 02 01', 'Penyediaan Gaji dan Tunjangan ASN', '5 1 01 01 08 0002', 'Tunjangan Pembulatan Gaji PPPK', 'DAU', 4000, 4000, 1581, 1472],
  ['5 01 01 2 02', 'KEGIATAN ADMINISTRASI KEUANGAN PERANGKAT DAERAH', '5 01 01 2 02 01', 'Penyediaan Gaji dan Tunjangan ASN', '5 1 01 02 01 0001', 'TPP Beban Kerja PNS', 'DAU', 358540175, 358540175, 358540175, 172781769],

  ['5 01 01 2 02', 'KEGIATAN ADMINISTRASI KEUANGAN PERANGKAT DAERAH', '5 01 01 2 02 02', 'Penyediaan Administrasi Pelaksanaan Tugas ASN', '5 1 01 03 07 0001', 'Honorarium Penanggungjawaban Pengelola Keuangan', 'DAU', 31536000, 31536000, 31536000, 24528000],
  ['5 01 01 2 02', 'KEGIATAN ADMINISTRASI KEUANGAN PERANGKAT DAERAH', '5 01 01 2 02 02', 'Penyediaan Administrasi Pelaksanaan Tugas ASN', '5 1 01 03 07 0001', 'Honorarium Penanggungjawaban Pengelola Keuangan', 'PD', 11052000, 11052000, 11052000, 0],

  ['5 01 01 2 02', 'KEGIATAN ADMINISTRASI KEUANGAN PERANGKAT DAERAH', '5 01 01 2 02 03', 'Pelaksanaan Penatausahaan dan Pengujian/Verifikasi Keuangan SKPD', '5 1 02 01 01 0024', 'ATK', 'DBH', 570540, 570540, 570540, 0],
  ['5 01 01 2 02', 'KEGIATAN ADMINISTRASI KEUANGAN PERANGKAT DAERAH', '5 01 01 2 02 03', 'Pelaksanaan Penatausahaan dan Pengujian/Verifikasi Keuangan SKPD', '5 1 02 01 01 0025', 'Kertas dan cover', 'DBH', 727075, 727075, 727075, 727075],
  ['5 01 01 2 02', 'KEGIATAN ADMINISTRASI KEUANGAN PERANGKAT DAERAH', '5 01 01 2 02 03', 'Pelaksanaan Penatausahaan dan Pengujian/Verifikasi Keuangan SKPD', '5 1 02 01 01 0026', 'Bahan Cetak', 'DBH', 5037500, 5037500, 5037500, 2292000],
  ['5 01 01 2 02', 'KEGIATAN ADMINISTRASI KEUANGAN PERANGKAT DAERAH', '5 01 01 2 02 03', 'Pelaksanaan Penatausahaan dan Pengujian/Verifikasi Keuangan SKPD', '5 1 02 01 01 0029', 'Bahan komputer', 'PD', 154000, 154000, 154000, 4000],
  ['5 01 01 2 02', 'KEGIATAN ADMINISTRASI KEUANGAN PERANGKAT DAERAH', '5 01 01 2 02 03', 'Pelaksanaan Penatausahaan dan Pengujian/Verifikasi Keuangan SKPD', '5 1 02 01 01 0029', 'Bahan komputer', 'DBH', 285000, 285000, 285000, 285000],
  ['5 01 01 2 02', 'KEGIATAN ADMINISTRASI KEUANGAN PERANGKAT DAERAH', '5 01 01 2 02 03', 'Pelaksanaan Penatausahaan dan Pengujian/Verifikasi Keuangan SKPD', '5 1 02 02 01 0071', 'Belanja Lembur', 'DAU', 4860000, 4860000, 15360000, 10443480],
  ['5 01 01 2 02', 'KEGIATAN ADMINISTRASI KEUANGAN PERANGKAT DAERAH', '5 01 01 2 02 03', 'Pelaksanaan Penatausahaan dan Pengujian/Verifikasi Keuangan SKPD', '5 1 02 02 01 0071', 'Belanja Lembur', 'PD', 7200000, 2700000, 3690000, 2700000],

  ['5 01 01 2 02', 'KEGIATAN ADMINISTRASI KEUANGAN PERANGKAT DAERAH', '5 01 01 2 02 05', 'Koordinasi dan Penyusunan Laporan Keuangan Akhir Tahun SKPD', '5 1 02 01 01 0024', 'ATK', 'DBH', 386016, 386016, 386016, 0],
  ['5 01 01 2 02', 'KEGIATAN ADMINISTRASI KEUANGAN PERANGKAT DAERAH', '5 01 01 2 02 05', 'Koordinasi dan Penyusunan Laporan Keuangan Akhir Tahun SKPD', '5 1 02 01 01 0025', 'Kertas dan cover', 'DBH', 652080, 652080, 652080, 652080],
  ['5 01 01 2 02', 'KEGIATAN ADMINISTRASI KEUANGAN PERANGKAT DAERAH', '5 01 01 2 02 05', 'Koordinasi dan Penyusunan Laporan Keuangan Akhir Tahun SKPD', '5 1 02 01 01 0026', 'Bahan cetak', 'DBH', 4689072, 4689072, 4689072, 4659500],
  ['5 01 01 2 02', 'KEGIATAN ADMINISTRASI KEUANGAN PERANGKAT DAERAH', '5 01 01 2 02 05', 'Koordinasi dan Penyusunan Laporan Keuangan Akhir Tahun SKPD', '5 1 02 01 01 0029', 'Bahan komputer', 'DBH', 1235000, 1235000, 1235000, 1235000],
  ['5 01 01 2 02', 'KEGIATAN ADMINISTRASI KEUANGAN PERANGKAT DAERAH', '5 01 01 2 02 05', 'Koordinasi dan Penyusunan Laporan Keuangan Akhir Tahun SKPD', '5 1 02 02 01 0071', 'Belanja Lembur', 'DBH', 3600000, 3600000, 3600000, 3597900],
  ['5 01 01 2 02', 'KEGIATAN ADMINISTRASI KEUANGAN PERANGKAT DAERAH', '5 01 01 2 02 05', 'Koordinasi dan Penyusunan Laporan Keuangan Akhir Tahun SKPD', '5 1 02 02 01 0071', 'Belanja Lembur', 'PD', 9000000, 9000000, 9000000, 9000000],

  ['5 01 01 2 02', 'KEGIATAN ADMINISTRASI KEUANGAN PERANGKAT DAERAH', '5 01 01 2 02 07', 'Koordinasi dan Penyusunan Laporan Keuangan Bulanan/Triwulanan/Semesteran SKPD', '5 1 02 01 01 0024', 'ATK', 'DBH', 554934, 554934, 554934, 550780],
  ['5 01 01 2 02', 'KEGIATAN ADMINISTRASI KEUANGAN PERANGKAT DAERAH', '5 01 01 2 02 07', 'Koordinasi dan Penyusunan Laporan Keuangan Bulanan/Triwulanan/Semesteran SKPD', '5 1 02 01 01 0025', 'Kertas dan cover', 'DBH', 795775, 795775, 795775, 795775],
  ['5 01 01 2 02', 'KEGIATAN ADMINISTRASI KEUANGAN PERANGKAT DAERAH', '5 01 01 2 02 07', 'Koordinasi dan Penyusunan Laporan Keuangan Bulanan/Triwulanan/Semesteran SKPD', '5 1 02 01 01 0026', 'Bahan cetak', 'DBH', 3187244, 3187244, 3187244, 3187244],
  ['5 01 01 2 02', 'KEGIATAN ADMINISTRASI KEUANGAN PERANGKAT DAERAH', '5 01 01 2 02 07', 'Koordinasi dan Penyusunan Laporan Keuangan Bulanan/Triwulanan/Semesteran SKPD', '5 1 02 02 01 0071', 'Belanja Lembur', 'DAU', 4500000, 4500000, 4500000, 3853800],

  ['5 01 01 2 02', 'KEGIATAN ADMINISTRASI KEUANGAN PERANGKAT DAERAH', '5 01 01 2 02 08', 'Penyusunan Pelaporan dan Analisis Prognosis Realisasi Anggaran', '5 1 02 01 01 0024', 'ATK', 'DAU', 310456, 310456, 310456, 0],
  ['5 01 01 2 02', 'KEGIATAN ADMINISTRASI KEUANGAN PERANGKAT DAERAH', '5 01 01 2 02 08', 'Penyusunan Pelaporan dan Analisis Prognosis Realisasi Anggaran', '5 1 02 01 01 0025', 'Kertas dan Cover', 'DAU', 867915, 867915, 867915, 0],
  ['5 01 01 2 02', 'KEGIATAN ADMINISTRASI KEUANGAN PERANGKAT DAERAH', '5 01 01 2 02 08', 'Penyusunan Pelaporan dan Analisis Prognosis Realisasi Anggaran', '5 1 02 01 01 0026', 'Bahan Cetak', 'DAU', 4041670, 4041670, 0, 0],

  // Kegiatan 5 01 01 2 03
  ['5 01 01 2 03', 'KEGIATAN ADMINISTRASI BARANG MILIK DAERAH PADA PERANGKAT DAERAH', '5 01 01 2 03 01', 'Penyusunan Perencanaan Kebutuhan BMD SKPD', '5 1 02 01 01 0024', 'ATK', 'DBH', 316932, 316932, 316932, 187500],
  ['5 01 01 2 03', 'KEGIATAN ADMINISTRASI BARANG MILIK DAERAH PADA PERANGKAT DAERAH', '5 01 01 2 03 01', 'Penyusunan Perencanaan Kebutuhan BMD SKPD', '5 1 02 01 01 0025', 'Kertas dan Cover', 'DBH', 727075, 727075, 727075, 659520],
  ['5 01 01 2 03', 'KEGIATAN ADMINISTRASI BARANG MILIK DAERAH PADA PERANGKAT DAERAH', '5 01 01 2 03 01', 'Penyusunan Perencanaan Kebutuhan BMD SKPD', '5 1 02 01 01 0026', 'Bahan Cetak', 'DBH', 960000, 960000, 960000, 960000],
  ['5 01 01 2 03', 'KEGIATAN ADMINISTRASI BARANG MILIK DAERAH PADA PERANGKAT DAERAH', '5 01 01 2 03 01', 'Penyusunan Perencanaan Kebutuhan BMD SKPD', '5 1 02 02 01 0071', 'Belanja Lembur', 'DAU', 0, 0, 3090000, 0],
  ['5 01 01 2 03', 'KEGIATAN ADMINISTRASI BARANG MILIK DAERAH PADA PERANGKAT DAERAH', '5 01 01 2 03 01', 'Penyusunan Perencanaan Kebutuhan BMD SKPD', '5 1 02 02 01 0071', 'Belanja Lembur', 'DBH', 0, 0, 90000, 0],

  ['5 01 01 2 03', 'KEGIATAN ADMINISTRASI BARANG MILIK DAERAH PADA PERANGKAT DAERAH', '5 01 01 2 03 05', 'Rekonsiliasi dan Penyusunan Laporan BMD SKPD', '5 1 02 01 01 0024', 'ATK', 'DAU', 754035, 754035, 754035, 718608],
  ['5 01 01 2 03', 'KEGIATAN ADMINISTRASI BARANG MILIK DAERAH PADA PERANGKAT DAERAH', '5 01 01 2 03 05', 'Rekonsiliasi dan Penyusunan Laporan BMD SKPD', '5 1 02 01 01 0025', 'Kertas dan Cover', 'DAU', 727075, 727075, 727075, 727075],
  ['5 01 01 2 03', 'KEGIATAN ADMINISTRASI BARANG MILIK DAERAH PADA PERANGKAT DAERAH', '5 01 01 2 03 05', 'Rekonsiliasi dan Penyusunan Laporan BMD SKPD', '5 1 02 01 01 0026', 'Bahan Cetak', 'DAU', 3085727, 3085727, 3085727, 3085500],
  ['5 01 01 2 03', 'KEGIATAN ADMINISTRASI BARANG MILIK DAERAH PADA PERANGKAT DAERAH', '5 01 01 2 03 05', 'Rekonsiliasi dan Penyusunan Laporan BMD SKPD', '5 1 02 01 01 0029', 'Bahan Komputer', 'DAU', 1580250, 1580250, 1580250, 1580250],

  ['5 01 01 2 03', 'KEGIATAN ADMINISTRASI BARANG MILIK DAERAH PADA PERANGKAT DAERAH', '5 01 01 2 03 06', 'Penatausahaan BMD pada SKPD', '5 1 02 01 01 0024', 'ATK', 'DAU', 636845, 636845, 636845, 332500],
  ['5 01 01 2 03', 'KEGIATAN ADMINISTRASI BARANG MILIK DAERAH PADA PERANGKAT DAERAH', '5 01 01 2 03 06', 'Penatausahaan BMD pada SKPD', '5 1 02 01 01 0025', 'Kertas dan Cover', 'DBH', 727075, 727075, 727075, 727075],
  ['5 01 01 2 03', 'KEGIATAN ADMINISTRASI BARANG MILIK DAERAH PADA PERANGKAT DAERAH', '5 01 01 2 03 06', 'Penatausahaan BMD pada SKPD', '5 1 02 01 01 0026', 'Bahan Cetak', 'DAU', 561000, 561000, 561000, 561000],
  ['5 01 01 2 03', 'KEGIATAN ADMINISTRASI BARANG MILIK DAERAH PADA PERANGKAT DAERAH', '5 01 01 2 03 06', 'Penatausahaan BMD pada SKPD', '5 1 02 01 01 0029', 'Bahan komputer', 'DBH', 1807500, 1807500, 1807500, 1806000],
  ['5 01 01 2 03', 'KEGIATAN ADMINISTRASI BARANG MILIK DAERAH PADA PERANGKAT DAERAH', '5 01 01 2 03 06', 'Penatausahaan BMD pada SKPD', '5 1 01 03 08 0006', 'Jasa Pengelolaan BMD yg Menghasilkan Pendapatan', 'DAU', 2000000, 2000000, 2000000, 2000000],
  ['5 01 01 2 03', 'KEGIATAN ADMINISTRASI BARANG MILIK DAERAH PADA PERANGKAT DAERAH', '5 01 01 2 03 06', 'Penatausahaan BMD pada SKPD', '5 1 01 03 08 0006', 'Jasa Pengelolaan BMD yg Menghasilkan Pendapatan', 'PD', 2800000, 2800000, 2800000, 800000],

  // Kegiatan 5 01 01 2 05
  ['5 01 01 2 05', 'KEGIATAN ADMINISTRASI KEPEGAWAIAN PERANGKAT DAERAH', '5 01 01 2 05 03', 'Pendataan dan Pengolahan Administrasi Kepegawaian', '5 1 02 01 01 0024', 'ATK', 'DAU', 801325, 801325, 801325, 801325],
  ['5 01 01 2 05', 'KEGIATAN ADMINISTRASI KEPEGAWAIAN PERANGKAT DAERAH', '5 01 01 2 05 03', 'Pendataan dan Pengolahan Administrasi Kepegawaian', '5 1 02 01 01 0024', 'ATK', 'DBH', 303260, 303260, 303260, 66820],
  ['5 01 01 2 05', 'KEGIATAN ADMINISTRASI KEPEGAWAIAN PERANGKAT DAERAH', '5 01 01 2 05 03', 'Pendataan dan Pengolahan Administrasi Kepegawaian', '5 1 02 01 01 0025', 'Kertas dan Cover', 'DAU', 148850, 148850, 148850, 148850],
  ['5 01 01 2 05', 'KEGIATAN ADMINISTRASI KEPEGAWAIAN PERANGKAT DAERAH', '5 01 01 2 05 03', 'Pendataan dan Pengolahan Administrasi Kepegawaian', '5 1 02 01 01 0025', 'Kertas dan Cover', 'DBH', 709330, 709330, 709330, 460936],
  ['5 01 01 2 05', 'KEGIATAN ADMINISTRASI KEPEGAWAIAN PERANGKAT DAERAH', '5 01 01 2 05 03', 'Pendataan dan Pengolahan Administrasi Kepegawaian', '5 1 02 01 01 0029', 'Bahan komputer', 'DBH', 1567500, 1567500, 0, 0],

  // Kegiatan 5 01 01 2 06
  ['5 01 01 2 06', 'KEGIATAN ADMINISTRASI UMUM PERANGKAT DAERAH', '5 01 01 2 06 01', 'Penyediaan Komponen Instalasi Listrik/Penerangan Bangunan Kantor', '5 1 02 01 01 0031', 'Alat Listrik', 'DBH', 2814065, 2814065, 2814065, 2219000],

  ['5 01 01 2 06', 'KEGIATAN ADMINISTRASI UMUM PERANGKAT DAERAH', '5 01 01 2 06 04', 'Penyediaan Bahan Logistik Kantor', '5 1 02 01 01 0024', 'ATK', 'DBH', 3380472, 3380472, 3380472, 3380472],
  ['5 01 01 2 06', 'KEGIATAN ADMINISTRASI UMUM PERANGKAT DAERAH', '5 01 01 2 06 04', 'Penyediaan Bahan Logistik Kantor', '5 1 02 01 01 0024', 'ATK', 'PD', 4995982, 4995982, 4995982, 2604546],
  ['5 01 01 2 06', 'KEGIATAN ADMINISTRASI UMUM PERANGKAT DAERAH', '5 01 01 2 06 04', 'Penyediaan Bahan Logistik Kantor', '5 1 02 01 01 0024', 'ATK', 'DAU', 0, 0, 955525, 0],
  ['5 01 01 2 06', 'KEGIATAN ADMINISTRASI UMUM PERANGKAT DAERAH', '5 01 01 2 06 04', 'Penyediaan Bahan Logistik Kantor', '5 1 02 01 01 0025', 'Kertas dan Cover', 'DBH', 4820450, 4820450, 4820450, 4775067],
  ['5 01 01 2 06', 'KEGIATAN ADMINISTRASI UMUM PERANGKAT DAERAH', '5 01 01 2 06 04', 'Penyediaan Bahan Logistik Kantor', '5 1 02 01 01 0025', 'Kertas dan Cover', 'PD', 6766950, 6702208, 6702208, 6702208],
  ['5 01 01 2 06', 'KEGIATAN ADMINISTRASI UMUM PERANGKAT DAERAH', '5 01 01 2 06 04', 'Penyediaan Bahan Logistik Kantor', '5 1 02 01 01 0025', 'Kertas dan Cover', 'DAU', 0, 0, 5453640, 0],
  ['5 01 01 2 06', 'KEGIATAN ADMINISTRASI UMUM PERANGKAT DAERAH', '5 01 01 2 06 04', 'Penyediaan Bahan Logistik Kantor', '5 1 02 01 01 0029', 'Bahan komputer', 'DAU', 1095000, 1095000, 4670000, 1095000],
  ['5 01 01 2 06', 'KEGIATAN ADMINISTRASI UMUM PERANGKAT DAERAH', '5 01 01 2 06 04', 'Penyediaan Bahan Logistik Kantor', '5 1 02 01 01 0029', 'Bahan komputer', 'DBH', 730000, 730000, 730000, 730000],
  ['5 01 01 2 06', 'KEGIATAN ADMINISTRASI UMUM PERANGKAT DAERAH', '5 01 01 2 06 04', 'Penyediaan Bahan Logistik Kantor', '5 1 02 01 01 0029', 'Bahan komputer', 'PD', 7450000, 7450000, 7450000, 7450000],

  ['5 01 01 2 06', 'KEGIATAN ADMINISTRASI UMUM PERANGKAT DAERAH', '5 01 01 2 06 05', 'Penyediaan Bahan Cetakan dan Penggandaan', '5 1 02 01 01 0026', 'Bahan cetak', 'DAU', 25377, 25377, 6627255, 1702870],
  ['5 01 01 2 06', 'KEGIATAN ADMINISTRASI UMUM PERANGKAT DAERAH', '5 01 01 2 06 05', 'Penyediaan Bahan Cetakan dan Penggandaan', '5 1 02 01 01 0026', 'Bahan cetak', 'DBH', 14149684, 14149684, 12718434, 11974572],

  ['5 01 01 2 06', 'KEGIATAN ADMINISTRASI UMUM PERANGKAT DAERAH', '5 01 01 2 06 08', 'Fasilitasi Kunjungan Tamu', '5 1 02 01 01 0052', 'Makanan dan Minuman Rapat', 'DBH', 10140000, 10140000, 21383250, 16540000],
  ['5 01 01 2 06', 'KEGIATAN ADMINISTRASI UMUM PERANGKAT DAERAH', '5 01 01 2 06 08', 'Fasilitasi Kunjungan Tamu', '5 1 02 01 01 0053', 'Makanan dan Minuman Rapat', 'PD', 25740000, 25740000, 25740000, 25695000],
  ['5 01 01 2 06', 'KEGIATAN ADMINISTRASI UMUM PERANGKAT DAERAH', '5 01 01 2 06 08', 'Fasilitasi Kunjungan Tamu', '5 1 02 01 01 0053', 'Makanan dan Minuman Rapat', 'DAU', 0, 0, 13768750, 0],

  ['5 01 01 2 06', 'KEGIATAN ADMINISTRASI UMUM PERANGKAT DAERAH', '5 01 01 2 06 09', 'Penyelenggaraan Rapat Koordinasi dan Konsultasi SKPD', '5 1 02 04 01 0001', 'Perjalanan Dinas Dalam Kota', 'DBH', 940000, 620000, 8250000, 6200000],
  ['5 01 01 2 06', 'KEGIATAN ADMINISTRASI UMUM PERANGKAT DAERAH', '5 01 01 2 06 09', 'Penyelenggaraan Rapat Koordinasi dan Konsultasi SKPD', '5 1 02 04 01 0001', 'Perjalanan Dinas Dalam Kota', 'PD', 8930000, 9250000, 150000, 0],
  ['5 01 01 2 06', 'KEGIATAN ADMINISTRASI UMUM PERANGKAT DAERAH', '5 01 01 2 06 09', 'Penyelenggaraan Rapat Koordinasi dan Konsultasi SKPD', '5 1 02 04 01 0001', 'Perjalanan Dinas Biasa', 'DBH', 25097000, 596000, 26792000, 13550100],
  ['5 01 01 2 06', 'KEGIATAN ADMINISTRASI UMUM PERANGKAT DAERAH', '5 01 01 2 06 09', 'Penyelenggaraan Rapat Koordinasi dan Konsultasi SKPD', '5 1 02 04 01 0001', 'Perjalanan Dinas Biasa', 'Pajak Daerah', 114002000, 100921000, 87721000, 79958455],
  ['5 01 01 2 06', 'KEGIATAN ADMINISTRASI UMUM PERANGKAT DAERAH', '5 01 01 2 06 09', 'Penyelenggaraan Rapat Koordinasi dan Konsultasi SKPD', '5 1 02 04 01 0001', 'Perjalanan Dinas Biasa', 'Penghematan Belanja', 0, 0, 68600000, 16701100],
  ['5 01 01 2 06', 'KEGIATAN ADMINISTRASI UMUM PERANGKAT DAERAH', '5 01 01 2 06 09', 'Penyelenggaraan Rapat Koordinasi dan Konsultasi SKPD', '5 1 02 04 01 0001', 'Perjalanan Dinas Biasa', 'DAU', 0, 0, 45058548, 21302032],

  // Kegiatan 5 01 01 2 07
  ['5 01 01 2 07', 'KEGIATAN PENGADAAN BARANG MILIK DAERAH PENUNJANG URUSAN PEMERINTAH DAERAH', '5 01 01 2 07 06', 'Pengadaan Peralatan dan Mesin Lainnya', '5 1 02 10 01 0002', 'Belanja Modal Personal Computer', 'DAU', 0, 0, 36436347, 0],
  ['5 01 01 2 07', 'KEGIATAN PENGADAAN BARANG MILIK DAERAH PENUNJANG URUSAN PEMERINTAH DAERAH', '5 01 01 2 07 06', 'Pengadaan Peralatan dan Mesin Lainnya', '5 1 02 10 01 0002', 'Belanja Modal Personal Computer', 'DBH', 0, 0, 15000000, 0],
  ['5 01 01 2 07', 'KEGIATAN PENGADAAN BARANG MILIK DAERAH PENUNJANG URUSAN PEMERINTAH DAERAH', '5 01 01 2 07 06', 'Pengadaan Peralatan dan Mesin Lainnya', '5 1 02 02 01 0003', 'Belanja Modal Komputer Unit Lainnya', 'DAU', 0, 0, 3500000, 0],
  ['5 01 01 2 07', 'KEGIATAN PENGADAAN BARANG MILIK DAERAH PENUNJANG URUSAN PEMERINTAH DAERAH', '5 01 01 2 07 06', 'Pengadaan Peralatan dan Mesin Lainnya', '5 1 02 02 01 0003', 'Belanja Modal Komputer Unit Lainnya', 'DBH', 0, 0, 2236000, 0],

  // Kegiatan 5 01 01 2 08
  ['5 01 01 2 08', 'KEGIATAN PENYEDIAAN JASA PENUNJANG URUSAN PEMERINTAHAN DAERAH', '5 01 01 2 08 02', 'Penyediaan Jasa Komunikasi, Sumber Daya Air dan Listrik', '5 1 02 02 01 0061', 'Belanja Tagihan Listrik', 'DAU', 14220875, 14220875, 14220875, 14220875],
  ['5 01 01 2 08', 'KEGIATAN PENYEDIAAN JASA PENUNJANG URUSAN PEMERINTAHAN DAERAH', '5 01 01 2 08 02', 'Penyediaan Jasa Komunikasi, Sumber Daya Air dan Listrik', '5 1 02 02 01 0061', 'Belanja Tagihan Listrik', 'PD', 20400000, 20400000, 28403755, 9828125],
  ['5 01 01 2 08', 'KEGIATAN PENYEDIAAN JASA PENUNJANG URUSAN PEMERINTAHAN DAERAH', '5 01 01 2 08 02', 'Penyediaan Jasa Komunikasi, Sumber Daya Air dan Listrik', '5 1 02 02 01 0063', 'Kawat/Faksimili/Internet/TV Berlangganan', 'DAU', 13965000, 11775000, 10680000, 6656500],
  ['5 01 01 2 08', 'KEGIATAN PENYEDIAAN JASA PENUNJANG URUSAN PEMERINTAHAN DAERAH', '5 01 01 2 08 02', 'Penyediaan Jasa Komunikasi, Sumber Daya Air dan Listrik', '5 1 02 02 01 0063', 'Kawat/Faksimili/Internet/TV Berlangganan', 'PD', 3780000, 3780000, 3780000, 3692500],

  ['5 01 01 2 08', 'KEGIATAN PENYEDIAAN JASA PENUNJANG URUSAN PEMERINTAHAN DAERAH', '5 01 01 2 08 04', 'Penyediaan Jasa Pelayanan Umum Kantor', '5 1 02 01 01 0030', 'Perabot Kantor', 'DAU', 143125, 143125, 143125, 0],
  ['5 01 01 2 08', 'KEGIATAN PENYEDIAAN JASA PENUNJANG URUSAN PEMERINTAHAN DAERAH', '5 01 01 2 08 04', 'Penyediaan Jasa Pelayanan Umum Kantor', '5 1 02 01 01 0030', 'Perabot Kantor', 'PD', 14369435, 14369435, 14369435, 11138500],
  ['5 01 01 2 08', 'KEGIATAN PENYEDIAAN JASA PENUNJANG URUSAN PEMERINTAHAN DAERAH', '5 01 01 2 08 04', 'Penyediaan Jasa Pelayanan Umum Kantor', '5 1 02 01 01 0043', 'Natura dan Pakan Natura', 'PD', 800000, 800000, 800000, 56000],
  ['5 01 01 2 08', 'KEGIATAN PENYEDIAAN JASA PENUNJANG URUSAN PEMERINTAHAN DAERAH', '5 01 01 2 08 04', 'Penyediaan Jasa Pelayanan Umum Kantor', '5 1 02 02 01 0030', 'Jasa Tenaga Kebersihan', 'DAU', 32000000, 32000000, 32000000, 30000000],
  ['5 01 01 2 08', 'KEGIATAN PENYEDIAAN JASA PENUNJANG URUSAN PEMERINTAHAN DAERAH', '5 01 01 2 08 04', 'Penyediaan Jasa Pelayanan Umum Kantor', '5 1 02 02 01 0030', 'Jasa Tenaga Kebersihan', 'PD', 24000000, 24000000, 24000000, 24000000],
  ['5 01 01 2 08', 'KEGIATAN PENYEDIAAN JASA PENUNJANG URUSAN PEMERINTAHAN DAERAH', '5 01 01 2 08 04', 'Penyediaan Jasa Pelayanan Umum Kantor', '5 1 02 02 01 0030', 'Jasa Tenaga Kebersihan', 'Penghematan Belanja', 0, 0, 16000000, 0],
  ['5 01 01 2 08', 'KEGIATAN PENYEDIAAN JASA PENUNJANG URUSAN PEMERINTAHAN DAERAH', '5 01 01 2 08 04', 'Penyediaan Jasa Pelayanan Umum Kantor', '5 1 02 02 01 0031', 'Jasa Tenaga Keamanan', 'DAU', 18000000, 18000000, 18000000, 18000000],
  ['5 01 01 2 08', 'KEGIATAN PENYEDIAAN JASA PENUNJANG URUSAN PEMERINTAHAN DAERAH', '5 01 01 2 08 04', 'Penyediaan Jasa Pelayanan Umum Kantor', '5 1 02 02 01 0033', 'Jasa Tenaga Supir', 'DAU', 18000000, 18000000, 18000000, 11250000],
  ['5 01 01 2 08', 'KEGIATAN PENYEDIAAN JASA PENUNJANG URUSAN PEMERINTAHAN DAERAH', '5 01 01 2 08 04', 'Penyediaan Jasa Pelayanan Umum Kantor', '5 1 02 02 01 0033', 'Jasa Tenaga Supir', 'PD', 9000000, 9000000, 4500000, 4500000],
  ['5 01 01 2 08', 'KEGIATAN PENYEDIAAN JASA PENUNJANG URUSAN PEMERINTAHAN DAERAH', '5 01 01 2 08 04', 'Penyediaan Jasa Pelayanan Umum Kantor', '5 1 02 02 01 0088', 'Jasa PPPK Paruh Waktu operator layanan operasional', 'DAU', 9000000, 9000000, 13000000, 9000000],

  // Kegiatan 5 01 01 2 09
  ['5 01 01 2 09', 'PEMELIHARAAN BARANG MILIK DAERAH PENUNJANG URUSAN PEMERINTAHAN DAERAH', '5 01 01 2 09 01', 'Penyediaan Jasa Pemeliharaan, Biaya Pemeliharaan, dan Pajak Kendaraan Perorangan Dinas', '5 1 02 01 01 0035', 'Kendaraan Dinas Bermotor Perorangan', 'DAU', 15000000, 15000000, 15000000, 14925000],
  ['5 01 01 2 09', 'PEMELIHARAAN BARANG MILIK DAERAH PENUNJANG URUSAN PEMERINTAHAN DAERAH', '5 01 01 2 09 01', 'Penyediaan Jasa Pemeliharaan, Biaya Pemeliharaan, dan Pajak Kendaraan Perorangan Dinas', '5 1 02 01 01 0035', 'Kendaraan Dinas Bermotor Perorangan', 'PD', 25000000, 25000000, 25000000, 25000000],
  ['5 01 01 2 09', 'PEMELIHARAAN BARANG MILIK DAERAH PENUNJANG URUSAN PEMERINTAHAN DAERAH', '5 01 01 2 09 01', 'Penyediaan Jasa Pemeliharaan, Biaya Pemeliharaan, dan Pajak Kendaraan Perorangan Dinas', '5 1 02 01 01 0035', 'Kendaraan Dinas Bermotor Perorangan', 'Penghematan Belanja', 0, 0, 25000000, 11825000],

  ['5 01 01 2 09', 'PEMELIHARAAN BARANG MILIK DAERAH PENUNJANG URUSAN PEMERINTAHAN DAERAH', '5 01 01 2 09 02', 'Penyediaan Jasa Pemeliharaan, Pajak dan Perizinan Kendaraan Dinas Operasional/Lapangan', '5 1 02 01 01 0004', 'Bahan Bakar dan Pelumas', 'DAU', 7125000, 7125000, 11540005, 9067102],
  ['5 01 01 2 09', 'PEMELIHARAAN BARANG MILIK DAERAH PENUNJANG URUSAN PEMERINTAHAN DAERAH', '5 01 01 2 09 02', 'Penyediaan Jasa Pemeliharaan, Pajak dan Perizinan Kendaraan Dinas Operasional/Lapangan', '5 1 02 01 01 0004', 'Bahan Bakar dan Pelumas', 'PD', 4050000, 4050000, 18206245, 10134000],
  ['5 01 01 2 09', 'PEMELIHARAAN BARANG MILIK DAERAH PENUNJANG URUSAN PEMERINTAHAN DAERAH', '5 01 01 2 09 02', 'Penyediaan Jasa Pemeliharaan, Pajak dan Perizinan Kendaraan Dinas Operasional/Lapangan', '5 1 02 01 01 0004', 'Bahan Bakar dan Pelumas', 'Penghematan Belanja', 0, 0, 1995452, 0],
  ['5 01 01 2 09', 'PEMELIHARAAN BARANG MILIK DAERAH PENUNJANG URUSAN PEMERINTAHAN DAERAH', '5 01 01 2 09 02', 'Penyediaan Jasa Pemeliharaan, Pajak dan Perizinan Kendaraan Dinas Operasional/Lapangan', '5 1 02 02 01 0067', 'Pembayaran Pajak, Bea, dan Perizinan', 'DAU', 2231405, 2231405, 2231405, 2221874],
  ['5 01 01 2 09', 'PEMELIHARAAN BARANG MILIK DAERAH PENUNJANG URUSAN PEMERINTAHAN DAERAH', '5 01 01 2 09 02', 'Penyediaan Jasa Pemeliharaan, Pajak dan Perizinan Kendaraan Dinas Operasional/Lapangan', '5 1 02 02 01 0067', 'Pembayaran Pajak, Bea, dan Perizinan', 'PD', 0, 0, 3141500, 0],

  ['5 01 01 2 09', 'PEMELIHARAAN BARANG MILIK DAERAH PENUNJANG URUSAN PEMERINTAHAN DAERAH', '5 01 01 2 09 06', 'Pemeliharaan Peralatan dan Mesin Lainnya', '5 1 02 03 02 0121', 'Alat Pendingin', 'DAU', 1554000, 1554000, 3384000, 0],
  ['5 01 01 2 09', 'PEMELIHARAAN BARANG MILIK DAERAH PENUNJANG URUSAN PEMERINTAHAN DAERAH', '5 01 01 2 09 06', 'Pemeliharaan Peralatan dan Mesin Lainnya', '5 1 02 03 02 0121', 'Alat Pendingin', 'PD', 6100000, 3050000, 3050000, 0],
  ['5 01 01 2 09', 'PEMELIHARAAN BARANG MILIK DAERAH PENUNJANG URUSAN PEMERINTAHAN DAERAH', '5 01 01 2 09 06', 'Pemeliharaan Peralatan dan Mesin Lainnya', '5 1 02 03 02 0405', 'Personal Komputer', 'DAU', 3650000, 3650000, 3650000, 3050000],
  ['5 01 01 2 09', 'PEMELIHARAAN BARANG MILIK DAERAH PENUNJANG URUSAN PEMERINTAHAN DAERAH', '5 01 01 2 09 06', 'Pemeliharaan Peralatan dan Mesin Lainnya', '5 1 02 03 02 0405', 'Personal Komputer', 'PD', 0, 0, 3650000, 1300000],
  ['5 01 01 2 09', 'PEMELIHARAAN BARANG MILIK DAERAH PENUNJANG URUSAN PEMERINTAHAN DAERAH', '5 01 01 2 09 06', 'Pemeliharaan Peralatan dan Mesin Lainnya', '5 1 02 03 02 0409', 'Peralatan Personal Komputer', 'DAU', 4000000, 4000000, 7000000, 4000000],
  ['5 01 01 2 09', 'PEMELIHARAAN BARANG MILIK DAERAH PENUNJANG URUSAN PEMERINTAHAN DAERAH', '5 01 01 2 09 06', 'Pemeliharaan Peralatan dan Mesin Lainnya', '5 1 02 03 02 0409', 'Peralatan Personal Komputer', 'PD', 5000000, 2000000, 2000000, 1650000],
];

// Program 5 01 02 — PROGRAM PERENCANAAN, PENGENDALIAN DAN EVALUASI PEMBANGUNAN DAERAH
const P2_ROWS: CompactRow[] = [
  ['5 01 02 2 01', 'KEGIATAN PENYUSUNAN PERENCANAAN DAN PENDANAAN', '5 01 02 2 01 01', 'Analisis Kondisi Daerah, Permasalahan, dan Isu Strategis Pembangunan Daerah', '5 1 02 01 01 0026', 'Bahan Cetak', 'DBH', 432000, 432000, 432000, 0],
  ['5 01 02 2 01', 'KEGIATAN PENYUSUNAN PERENCANAAN DAN PENDANAAN', '5 01 02 2 01 01', 'Analisis Kondisi Daerah, Permasalahan, dan Isu Strategis Pembangunan Daerah', '5 1 02 01 01 0052', 'Makanan dan Minuman Rapat', 'DBH', 4440000, 4440000, 4440000, 4440000],

  ['5 01 02 2 01', 'KEGIATAN PENYUSUNAN PERENCANAAN DAN PENDANAAN', '5 01 02 2 01 02', 'Koordinasi Penelaahan Dokumen Perencanaan Pembangunan Daerah dengan Dokumen Kebijakan Lainnya', '5 1 02 01 01 0026', 'Bahan Cetak', 'DBH', 432000, 432000, 432000, 0],
  ['5 01 02 2 01', 'KEGIATAN PENYUSUNAN PERENCANAAN DAN PENDANAAN', '5 01 02 2 01 02', 'Koordinasi Penelaahan Dokumen Perencanaan Pembangunan Daerah dengan Dokumen Kebijakan Lainnya', '5 1 02 01 01 0052', 'Makanan dan Minuman Rapat', 'DBH', 4440000, 4440000, 4440000, 4125000],

  ['5 01 02 2 01', 'KEGIATAN PENYUSUNAN PERENCANAAN DAN PENDANAAN', '5 01 02 2 01 03', 'Pelaksanaan Konsultasi Publik', '5 1 02 01 01 0026', 'Bahan Cetak', 'DBH', 432000, 432000, 432000, 272700],
  ['5 01 02 2 01', 'KEGIATAN PENYUSUNAN PERENCANAAN DAN PENDANAAN', '5 01 02 2 01 03', 'Pelaksanaan Konsultasi Publik', '5 1 02 01 01 0052', 'Makanan dan Minuman Rapat', 'DBH', 5920000, 5920000, 5920000, 5920000],
  ['5 01 02 2 01', 'KEGIATAN PENYUSUNAN PERENCANAAN DAN PENDANAAN', '5 01 02 2 01 03', 'Pelaksanaan Konsultasi Publik', '5 1 02 02 01 0003', 'Honorarium Narasumber', 'DBH', 1700000, 1700000, 850000, 850000],

  ['5 01 02 2 01', 'KEGIATAN PENYUSUNAN PERENCANAAN DAN PENDANAAN', '5 01 02 2 01 04', 'Koordinasi Pelaksanaan Forum Perangkat Daerah/Lintas Perangkat Daerah', '5 1 02 01 01 0026', 'Bahan Cetak', 'DBH', 432000, 432000, 432000, 431790],
  ['5 01 02 2 01', 'KEGIATAN PENYUSUNAN PERENCANAAN DAN PENDANAAN', '5 01 02 2 01 04', 'Koordinasi Pelaksanaan Forum Perangkat Daerah/Lintas Perangkat Daerah', '5 1 02 01 01 0052', 'Makanan dan Minuman Rapat', 'DBH', 4374000, 4374000, 4374000, 4345000],
  ['5 01 02 2 01', 'KEGIATAN PENYUSUNAN PERENCANAAN DAN PENDANAAN', '5 01 02 2 01 04', 'Koordinasi Pelaksanaan Forum Perangkat Daerah/Lintas Perangkat Daerah', '5 1 02 02 01 0003', 'Honorarium Narasumber', 'DBH', 1700000, 1700000, 1700000, 1700000],

  ['5 01 02 2 01', 'KEGIATAN PENYUSUNAN PERENCANAAN DAN PENDANAAN', '5 01 02 2 01 05', 'Pelaksanaan Musrenbang Kabupaten/Kota', '5 1 02 01 01 0025', 'Kertas dan Cover', 'DBH', 297700, 297700, 297700, 297700],
  ['5 01 02 2 01', 'KEGIATAN PENYUSUNAN PERENCANAAN DAN PENDANAAN', '5 01 02 2 01 05', 'Pelaksanaan Musrenbang Kabupaten/Kota', '5 1 02 01 01 0026', 'Bahan Cetak', 'DBH', 1504500, 1504500, 1504500, 1503200],
  ['5 01 02 2 01', 'KEGIATAN PENYUSUNAN PERENCANAAN DAN PENDANAAN', '5 01 02 2 01 05', 'Pelaksanaan Musrenbang Kabupaten/Kota', '5 1 02 01 01 0052', 'Makanan dan Minuman Rapat', 'DBH', 5920000, 2960000, 2960000, 2960000],
  ['5 01 02 2 01', 'KEGIATAN PENYUSUNAN PERENCANAAN DAN PENDANAAN', '5 01 02 2 01 05', 'Pelaksanaan Musrenbang Kabupaten/Kota', '5 1 02 01 01 0052', 'Makanan dan Minuman Rapat', 'PD', 6068000, 6068000, 6068000, 6068000],
  ['5 01 02 2 01', 'KEGIATAN PENYUSUNAN PERENCANAAN DAN PENDANAAN', '5 01 02 2 01 05', 'Pelaksanaan Musrenbang Kabupaten/Kota', '5 1 02 02 01 0003', 'Honorarium Narasumber', 'DBH', 1700000, 1700000, 1700000, 1700000],

  ['5 01 02 2 01', 'KEGIATAN PENYUSUNAN PERENCANAAN DAN PENDANAAN', '5 01 02 2 01 06', 'Penyiapan Bahan Koordinasi Musrenbang Kecamatan', '5 1 02 01 01 0026', 'Bahan Cetak', 'DBH', 500000, 500000, 500000, 500000],
  ['5 01 02 2 01', 'KEGIATAN PENYUSUNAN PERENCANAAN DAN PENDANAAN', '5 01 02 2 01 06', 'Penyiapan Bahan Koordinasi Musrenbang Kecamatan', '5 1 02 04 01 0003', 'Perjalanan Dinas Dalam Kota', 'PD', 10560000, 10560000, 10560000, 10560000],
  ['5 01 02 2 01', 'KEGIATAN PENYUSUNAN PERENCANAAN DAN PENDANAAN', '5 01 02 2 01 06', 'Penyiapan Bahan Koordinasi Musrenbang Kecamatan', '5 1 02 04 01 0003', 'Perjalanan Dinas Dalam Kota', 'DBH', 4980000, 4570000, 4570000, 4565000],

  ['5 01 02 2 01', 'KEGIATAN PENYUSUNAN PERENCANAAN DAN PENDANAAN', '5 01 02 2 01 07', 'Koordinasi Penyusunan dan Penetapan Dokumen Perencanaan Pembangunan Daerah Kabupaten/Kota', '5 1 02 01 01 0024', 'ATK', 'DBH', 1070660, 1070660, 1070660, 752640],
  ['5 01 02 2 01', 'KEGIATAN PENYUSUNAN PERENCANAAN DAN PENDANAAN', '5 01 02 2 01 07', 'Koordinasi Penyusunan dan Penetapan Dokumen Perencanaan Pembangunan Daerah Kabupaten/Kota', '5 1 02 01 01 0026', 'Bahan Cetak', 'DBH', 8480994, 8480994, 8480994, 4815200],
  ['5 01 02 2 01', 'KEGIATAN PENYUSUNAN PERENCANAAN DAN PENDANAAN', '5 01 02 2 01 07', 'Koordinasi Penyusunan dan Penetapan Dokumen Perencanaan Pembangunan Daerah Kabupaten/Kota', '5 1 02 01 01 0052', 'Makanan dan Minuman Rapat', 'DBH', 2080000, 2080000, 2080000, 1880000],
  ['5 01 02 2 01', 'KEGIATAN PENYUSUNAN PERENCANAAN DAN PENDANAAN', '5 01 02 2 01 07', 'Koordinasi Penyusunan dan Penetapan Dokumen Perencanaan Pembangunan Daerah Kabupaten/Kota', '5 1 02 02 01 0071', 'Belanja Lembur', 'PD', 17100000, 17100000, 17100000, 17100000],
  ['5 01 02 2 01', 'KEGIATAN PENYUSUNAN PERENCANAAN DAN PENDANAAN', '5 01 02 2 01 07', 'Koordinasi Penyusunan dan Penetapan Dokumen Perencanaan Pembangunan Daerah Kabupaten/Kota', '5 1 02 02 01 0071', 'Belanja Lembur', 'Penghematan Belanja', 0, 0, 20880000, 20874000],
  ['5 01 02 2 01', 'KEGIATAN PENYUSUNAN PERENCANAAN DAN PENDANAAN', '5 01 02 2 01 07', 'Koordinasi Penyusunan dan Penetapan Dokumen Perencanaan Pembangunan Daerah Kabupaten/Kota', '5 1 02 04 01 0001', 'Perjalanan Dinas Biasa', 'PD', 14472000, 14472000, 14472000, 13164000],
  ['5 01 02 2 01', 'KEGIATAN PENYUSUNAN PERENCANAAN DAN PENDANAAN', '5 01 02 2 01 07', 'Koordinasi Penyusunan dan Penetapan Dokumen Perencanaan Pembangunan Daerah Kabupaten/Kota', '5 1 02 04 01 0001', 'Perjalanan Dinas Biasa', 'DBH', 69730000, 69730000, 69730000, 69623224],
  ['5 01 02 2 01', 'KEGIATAN PENYUSUNAN PERENCANAAN DAN PENDANAAN', '5 01 02 2 01 07', 'Koordinasi Penyusunan dan Penetapan Dokumen Perencanaan Pembangunan Daerah Kabupaten/Kota', '5 1 02 04 01 0001', 'Perjalanan Dinas Biasa', 'Penghematan Belanja', 0, 0, 78121984, 25228600],
  ['5 01 02 2 01', 'KEGIATAN PENYUSUNAN PERENCANAAN DAN PENDANAAN', '5 01 02 2 01 07', 'Koordinasi Penyusunan dan Penetapan Dokumen Perencanaan Pembangunan Daerah Kabupaten/Kota', '5 1 02 10 01 0002', 'Belanja Modal Personal Computer', 'Penghematan Belanja', 0, 0, 24500000, 0],

  // Kegiatan 5 01 02 2 02
  ['5 01 02 2 02', 'KEGIATAN ANALISIS DATA DAN INFORMASI PEMERINTAHAN DAERAH BIDANG PERENCANAAN PEMBANGUNAN', '5 01 02 2 02 02', 'Pembinaan dan Pemanfaatan Data dan Informasi', '5 1 02 01 01 0024', 'ATK', 'DBH', 133640, 133640, 133640, 0],
  ['5 01 02 2 02', 'KEGIATAN ANALISIS DATA DAN INFORMASI PEMERINTAHAN DAERAH BIDANG PERENCANAAN PEMBANGUNAN', '5 01 02 2 02 02', 'Pembinaan dan Pemanfaatan Data dan Informasi', '5 1 02 01 01 0026', 'Bahan Cetak', 'DBH', 216000, 216000, 3358000, 0],
  ['5 01 02 2 02', 'KEGIATAN ANALISIS DATA DAN INFORMASI PEMERINTAHAN DAERAH BIDANG PERENCANAAN PEMBANGUNAN', '5 01 02 2 02 02', 'Pembinaan dan Pemanfaatan Data dan Informasi', '5 1 02 01 01 0052', 'Makanan dan Minuman Rapat', 'DBH', 6500000, 6500000, 10140000, 6240000],
  ['5 01 02 2 02', 'KEGIATAN ANALISIS DATA DAN INFORMASI PEMERINTAHAN DAERAH BIDANG PERENCANAAN PEMBANGUNAN', '5 01 02 2 02 02', 'Pembinaan dan Pemanfaatan Data dan Informasi', '5 1 02 02 01 0003', 'Honorarium Narasumber', 'DBH', 0, 0, 4700000, 0],

  // Kegiatan 5 01 02 2 03
  ['5 01 02 2 03', 'KEGIATAN PENGENDALIAN, EVALUASI DAN PELAPORAN BIDANG PERENCANAAN PEMBANGUNAN DAERAH', '5 01 02 2 03 01', 'Koordinasi Pengendalian Perencanaan dan Pelaksanaan Pembangunan Daerah', '5 1 02 01 01 0025', 'Kertas dan Cover', 'DBH', 91600, 91600, 91600, 0],
  ['5 01 02 2 03', 'KEGIATAN PENGENDALIAN, EVALUASI DAN PELAPORAN BIDANG PERENCANAAN PEMBANGUNAN DAERAH', '5 01 02 2 03 01', 'Koordinasi Pengendalian Perencanaan dan Pelaksanaan Pembangunan Daerah', '5 1 02 01 01 0026', 'Bahan Cetak', 'DBH', 1395725, 1395725, 1395725, 0],
  ['5 01 02 2 03', 'KEGIATAN PENGENDALIAN, EVALUASI DAN PELAPORAN BIDANG PERENCANAAN PEMBANGUNAN DAERAH', '5 01 02 2 03 01', 'Koordinasi Pengendalian Perencanaan dan Pelaksanaan Pembangunan Daerah', '5 1 02 01 01 0052', 'Makanan dan Minuman Rapat', 'DBH', 6760000, 6760000, 10920000, 6240000],
  ['5 01 02 2 03', 'KEGIATAN PENGENDALIAN, EVALUASI DAN PELAPORAN BIDANG PERENCANAAN PEMBANGUNAN DAERAH', '5 01 02 2 03 01', 'Koordinasi Pengendalian Perencanaan dan Pelaksanaan Pembangunan Daerah', '5 1 02 02 01 0003', 'Honorarium Narasumber', 'DBH', 0, 0, 7200000, 7200000],
  ['5 01 02 2 03', 'KEGIATAN PENGENDALIAN, EVALUASI DAN PELAPORAN BIDANG PERENCANAAN PEMBANGUNAN DAERAH', '5 01 02 2 03 01', 'Koordinasi Pengendalian Perencanaan dan Pelaksanaan Pembangunan Daerah', '5 1 02 02 01 0071', 'Belanja Lembur', 'DBH', 0, 0, 20400000, 0],

  ['5 01 02 2 03', 'KEGIATAN PENGENDALIAN, EVALUASI DAN PELAPORAN BIDANG PERENCANAAN PEMBANGUNAN DAERAH', '5 01 02 2 03 03', 'Monitoring, Evaluasi dan Penyusunan Laporan Berkala Pelaksanaan Pembangunan Daerah', '5 1 02 01 01 0025', 'Kertas dan Cover', 'DBH', 744250, 744250, 744250, 0],
  ['5 01 02 2 03', 'KEGIATAN PENGENDALIAN, EVALUASI DAN PELAPORAN BIDANG PERENCANAAN PEMBANGUNAN DAERAH', '5 01 02 2 03 03', 'Monitoring, Evaluasi dan Penyusunan Laporan Berkala Pelaksanaan Pembangunan Daerah', '5 1 02 01 01 0026', 'Bahan Cetak', 'DBH', 774800, 774800, 774800, 0],
  ['5 01 02 2 03', 'KEGIATAN PENGENDALIAN, EVALUASI DAN PELAPORAN BIDANG PERENCANAAN PEMBANGUNAN DAERAH', '5 01 02 2 03 03', 'Monitoring, Evaluasi dan Penyusunan Laporan Berkala Pelaksanaan Pembangunan Daerah', '5 1 02 04 01 0003', 'Perjalanan Dinas Dalam Kota', 'DBH', 8730000, 8730000, 2700000, 1715000],

  // Kegiatan 5 01 02 2 04
  ['5 01 02 2 04', 'KEGIATAN IMPLEMENTASI SIPD DI BIDANG PEMBANGUNAN DAERAH', '5 01 02 2 04 02', 'Penerapan Sistem Informasi Pemerintahan Daerah (SIPD) Bidang Pembangunan Daerah', '5 1 02 01 01 0024', 'ATK', 'DBH', 733992, 733992, 733992, 545456],
  ['5 01 02 2 04', 'KEGIATAN IMPLEMENTASI SIPD DI BIDANG PEMBANGUNAN DAERAH', '5 01 02 2 04 02', 'Penerapan Sistem Informasi Pemerintahan Daerah (SIPD) Bidang Pembangunan Daerah', '5 1 02 01 01 0025', 'Kertas dan Cover', 'DBH', 474030, 474030, 474030, 0],
  ['5 01 02 2 04', 'KEGIATAN IMPLEMENTASI SIPD DI BIDANG PEMBANGUNAN DAERAH', '5 01 02 2 04 02', 'Penerapan Sistem Informasi Pemerintahan Daerah (SIPD) Bidang Pembangunan Daerah', '5 1 02 01 01 0052', 'Makanan dan Minuman Rapat', 'DBH', 2880000, 2880000, 2880000, 2100000],
];

// Program 5 01 03 — PROGRAM KOORDINASI DAN SINKRONISASI PERENCANAAN PEMBANGUNAN DAERAH
const P3_ROWS: CompactRow[] = [
  // Kegiatan 5 01 03 2 01
  ['5 01 03 2 01', 'KEGIATAN KOORDINASI PERENCANAAN BIDANG PEMERINTAHAN DAN PEMBANGUNAN MANUSIA', '5 01 03 2 01 01', 'Koordinasi Penyusunan Dokumen Perencanaan Pembangunan Daerah Bidang Pemerintahan (RPJPD, RPJMD, RKPD)', '5 1 02 01 01 0024', 'ATK', 'DBH', 20560, 20560, 20560, 10000],
  ['5 01 03 2 01', 'KEGIATAN KOORDINASI PERENCANAAN BIDANG PEMERINTAHAN DAN PEMBANGUNAN MANUSIA', '5 01 03 2 01 01', 'Koordinasi Penyusunan Dokumen Perencanaan Pembangunan Daerah Bidang Pemerintahan (RPJPD, RPJMD, RKPD)', '5 1 02 01 01 0052', 'Makanan dan Minuman Rapat', 'DBH', 3000000, 3000000, 1480000, 1480000],

  ['5 01 03 2 01', 'KEGIATAN KOORDINASI PERENCANAAN BIDANG PEMERINTAHAN DAN PEMBANGUNAN MANUSIA', '5 01 03 2 01 02', 'Asistensi Penyusunan Dokumen Perencanaan Pembangunan Perangkat Daerah Bidang Pemerintahan', '5 1 02 01 01 0025', 'Kertas dan Cover', 'DBH', 143125, 143125, 143125, 143000],
  ['5 01 03 2 01', 'KEGIATAN KOORDINASI PERENCANAAN BIDANG PEMERINTAHAN DAN PEMBANGUNAN MANUSIA', '5 01 03 2 01 02', 'Asistensi Penyusunan Dokumen Perencanaan Pembangunan Perangkat Daerah Bidang Pemerintahan', '5 1 02 01 01 0052', 'Makanan dan Minuman Rapat', 'DBH', 4200000, 4200000, 1920000, 0],

  ['5 01 03 2 01', 'KEGIATAN KOORDINASI PERENCANAAN BIDANG PEMERINTAHAN DAN PEMBANGUNAN MANUSIA', '5 01 03 2 01 03', 'Koordinasi Pelaksanaan Sinergitas dan Harmonisasi Perencanaan Pembangunan Daerah Bidang Pemerintahan', '5 1 02 01 01 0024', 'ATK', 'DBH', 51400, 51400, 51400, 0],
  ['5 01 03 2 01', 'KEGIATAN KOORDINASI PERENCANAAN BIDANG PEMERINTAHAN DAN PEMBANGUNAN MANUSIA', '5 01 03 2 01 03', 'Koordinasi Pelaksanaan Sinergitas dan Harmonisasi Perencanaan Pembangunan Daerah Bidang Pemerintahan', '5 1 02 01 01 0025', 'Kertas dan Cover', 'DBH', 183200, 183200, 183200, 145415],
  ['5 01 03 2 01', 'KEGIATAN KOORDINASI PERENCANAAN BIDANG PEMERINTAHAN DAN PEMBANGUNAN MANUSIA', '5 01 03 2 01 03', 'Koordinasi Pelaksanaan Sinergitas dan Harmonisasi Perencanaan Pembangunan Daerah Bidang Pemerintahan', '5 1 02 01 01 0052', 'Makanan dan Minuman Rapat', 'DAU', 2100000, 2100000, 2100000, 750000],
  ['5 01 03 2 01', 'KEGIATAN KOORDINASI PERENCANAAN BIDANG PEMERINTAHAN DAN PEMBANGUNAN MANUSIA', '5 01 03 2 01 03', 'Koordinasi Pelaksanaan Sinergitas dan Harmonisasi Perencanaan Pembangunan Daerah Bidang Pemerintahan', '5 1 02 04 01 0003', 'Perjalanan Dinas Dalam Kota', 'DBH', 3600000, 3600000, 3600000, 3080000],

  ['5 01 03 2 01', 'KEGIATAN KOORDINASI PERENCANAAN BIDANG PEMERINTAHAN DAN PEMBANGUNAN MANUSIA', '5 01 03 2 01 04', 'Monitoring, Evaluasi dan Pelaporan Bidang Pemerintahan', '5 1 02 01 01 0024', 'ATK', 'DBH', 61680, 61680, 61680, 0],
  ['5 01 03 2 01', 'KEGIATAN KOORDINASI PERENCANAAN BIDANG PEMERINTAHAN DAN PEMBANGUNAN MANUSIA', '5 01 03 2 01 04', 'Monitoring, Evaluasi dan Pelaporan Bidang Pemerintahan', '5 1 02 01 01 0025', 'Kertas dan Cover', 'DBH', 183200, 183200, 183200, 0],
  ['5 01 03 2 01', 'KEGIATAN KOORDINASI PERENCANAAN BIDANG PEMERINTAHAN DAN PEMBANGUNAN MANUSIA', '5 01 03 2 01 04', 'Monitoring, Evaluasi dan Pelaporan Bidang Pemerintahan', '5 1 02 01 01 0052', 'Makanan dan Minuman Rapat', 'DBH', 3000000, 3000000, 2000000, 1200000],

  ['5 01 03 2 01', 'KEGIATAN KOORDINASI PERENCANAAN BIDANG PEMERINTAHAN DAN PEMBANGUNAN MANUSIA', '5 01 03 2 01 05', 'Koordinasi Penyusunan Dokumen Perencanaan Pembangunan Daerah Bidang Pembangunan Manusia', '5 1 02 01 01 0026', 'Bahan Cetak', 'DBH', 320600, 320600, 320600, 320500],
  ['5 01 03 2 01', 'KEGIATAN KOORDINASI PERENCANAAN BIDANG PEMERINTAHAN DAN PEMBANGUNAN MANUSIA', '5 01 03 2 01 05', 'Koordinasi Penyusunan Dokumen Perencanaan Pembangunan Daerah Bidang Pembangunan Manusia', '5 1 02 01 01 0052', 'Makanan dan Minuman Rapat', 'DBH', 1500000, 1500000, 0, 0],
  ['5 01 03 2 01', 'KEGIATAN KOORDINASI PERENCANAAN BIDANG PEMERINTAHAN DAN PEMBANGUNAN MANUSIA', '5 01 03 2 01 05', 'Koordinasi Penyusunan Dokumen Perencanaan Pembangunan Daerah Bidang Pembangunan Manusia', '5 1 02 04 01 0001', 'Perjalanan Dinas Biasa', 'DBH', 7666000, 7666000, 7491000, 7459000],

  ['5 01 03 2 01', 'KEGIATAN KOORDINASI PERENCANAAN BIDANG PEMERINTAHAN DAN PEMBANGUNAN MANUSIA', '5 01 03 2 01 06', 'Asistensi Penyusunan Dokumen Perencanaan Pembangunan Perangkat Daerah Bidang Pembangunan Manusia', '5 1 02 01 01 0025', 'Kertas dan Cover', 'DBH', 91600, 91600, 91600, 0],
  ['5 01 03 2 01', 'KEGIATAN KOORDINASI PERENCANAAN BIDANG PEMERINTAHAN DAN PEMBANGUNAN MANUSIA', '5 01 03 2 01 06', 'Asistensi Penyusunan Dokumen Perencanaan Pembangunan Perangkat Daerah Bidang Pembangunan Manusia', '5 1 02 01 01 0052', 'Makanan dan Minuman Rapat', 'DBH', 2100000, 2100000, 0, 0],

  ['5 01 03 2 01', 'KEGIATAN KOORDINASI PERENCANAAN BIDANG PEMERINTAHAN DAN PEMBANGUNAN MANUSIA', '5 01 03 2 01 07', 'Koordinasi Pelaksanaan Sinergitas dan Harmonisasi Perencanaan Pembangunan Daerah Bidang Pembangunan Manusia', '5 1 02 01 01 0025', 'Kertas dan Cover', 'DBH', 183200, 183200, 91600, 0],
  ['5 01 03 2 01', 'KEGIATAN KOORDINASI PERENCANAAN BIDANG PEMERINTAHAN DAN PEMBANGUNAN MANUSIA', '5 01 03 2 01 07', 'Koordinasi Pelaksanaan Sinergitas dan Harmonisasi Perencanaan Pembangunan Daerah Bidang Pembangunan Manusia', '5 1 02 01 01 0025', 'Kertas dan Cover', 'DAU', 0, 0, 91600, 0],
  ['5 01 03 2 01', 'KEGIATAN KOORDINASI PERENCANAAN BIDANG PEMERINTAHAN DAN PEMBANGUNAN MANUSIA', '5 01 03 2 01 07', 'Koordinasi Pelaksanaan Sinergitas dan Harmonisasi Perencanaan Pembangunan Daerah Bidang Pembangunan Manusia', '5 1 02 01 01 0052', 'Makanan dan Minuman Rapat', 'DBH', 1800000, 1800000, 1100000, 1100000],
  ['5 01 03 2 01', 'KEGIATAN KOORDINASI PERENCANAAN BIDANG PEMERINTAHAN DAN PEMBANGUNAN MANUSIA', '5 01 03 2 01 07', 'Koordinasi Pelaksanaan Sinergitas dan Harmonisasi Perencanaan Pembangunan Daerah Bidang Pembangunan Manusia', '5 1 02 04 01 0003', 'Perjalanan Dinas Dalam Kota', 'DBH', 1710000, 1710000, 0, 0],

  ['5 01 03 2 01', 'KEGIATAN KOORDINASI PERENCANAAN BIDANG PEMERINTAHAN DAN PEMBANGUNAN MANUSIA', '5 01 03 2 01 08', 'Monitoring, Evaluasi dan Pelaporan Bidang Pembangunan Manusia', '5 1 02 01 01 0024', 'ATK', 'DAU', 0, 0, 4112, 0],
  ['5 01 03 2 01', 'KEGIATAN KOORDINASI PERENCANAAN BIDANG PEMERINTAHAN DAN PEMBANGUNAN MANUSIA', '5 01 03 2 01 08', 'Monitoring, Evaluasi dan Pelaporan Bidang Pembangunan Manusia', '5 1 02 01 01 0025', 'Kertas dan Cover', 'DBH', 91600, 91600, 91600, 0],
  ['5 01 03 2 01', 'KEGIATAN KOORDINASI PERENCANAAN BIDANG PEMERINTAHAN DAN PEMBANGUNAN MANUSIA', '5 01 03 2 01 08', 'Monitoring, Evaluasi dan Pelaporan Bidang Pembangunan Manusia', '5 1 02 01 01 0026', 'Bahan Cetak', 'DBH', 72000, 72000, 72000, 0],
  ['5 01 03 2 01', 'KEGIATAN KOORDINASI PERENCANAAN BIDANG PEMERINTAHAN DAN PEMBANGUNAN MANUSIA', '5 01 03 2 01 08', 'Monitoring, Evaluasi dan Pelaporan Bidang Pembangunan Manusia', '5 1 02 02 01 0071', 'Belanja Lembur', 'Penghematan Belanja', 0, 0, 4500000, 0],
  ['5 01 03 2 01', 'KEGIATAN KOORDINASI PERENCANAAN BIDANG PEMERINTAHAN DAN PEMBANGUNAN MANUSIA', '5 01 03 2 01 08', 'Monitoring, Evaluasi dan Pelaporan Bidang Pembangunan Manusia', '5 1 02 04 01 0001', 'Perjalanan Dinas Biasa', 'Penghematan Belanja', 0, 0, 25444000, 0],
  ['5 01 03 2 01', 'KEGIATAN KOORDINASI PERENCANAAN BIDANG PEMERINTAHAN DAN PEMBANGUNAN MANUSIA', '5 01 03 2 01 08', 'Monitoring, Evaluasi dan Pelaporan Bidang Pembangunan Manusia', '5 1 02 04 01 0001', 'Perjalanan Dinas Biasa', 'DBH', 7375000, 7375000, 6030000, 4715000],

  // Kegiatan 5 01 03 2 02
  ['5 01 03 2 02', 'KEGIATAN KOORDINASI PERENCANAAN BIDANG PEREKONOMIAN DAN SDA', '5 01 03 2 02 01', 'Koordinasi Penyusunan Dokumen Perencanaan Pembangunan Daerah Bidang Perekonomian', '5 1 02 01 01 0024', 'ATK', 'Penghematan Belanja', 0, 0, 35980, 0],
  ['5 01 03 2 02', 'KEGIATAN KOORDINASI PERENCANAAN BIDANG PEREKONOMIAN DAN SDA', '5 01 03 2 02 01', 'Koordinasi Penyusunan Dokumen Perencanaan Pembangunan Daerah Bidang Perekonomian', '5 1 02 01 01 0025', 'Kertas dan Cover', 'DBH', 183200, 183200, 183200, 183200],
  ['5 01 03 2 02', 'KEGIATAN KOORDINASI PERENCANAAN BIDANG PEREKONOMIAN DAN SDA', '5 01 03 2 02 01', 'Koordinasi Penyusunan Dokumen Perencanaan Pembangunan Daerah Bidang Perekonomian', '5 1 02 01 01 0026', 'Bahan Cetak', 'DBH', 144000, 144000, 144000, 0],
  ['5 01 03 2 02', 'KEGIATAN KOORDINASI PERENCANAAN BIDANG PEREKONOMIAN DAN SDA', '5 01 03 2 02 01', 'Koordinasi Penyusunan Dokumen Perencanaan Pembangunan Daerah Bidang Perekonomian', '5 1 02 01 01 0052', 'Makanan dan Minuman Rapat', 'DBH', 1200000, 1200000, 400000, 400000],
  ['5 01 03 2 02', 'KEGIATAN KOORDINASI PERENCANAAN BIDANG PEREKONOMIAN DAN SDA', '5 01 03 2 02 01', 'Koordinasi Penyusunan Dokumen Perencanaan Pembangunan Daerah Bidang Perekonomian', '5 1 02 02 01 0071', 'Belanja Lembur', 'Penghematan Belanja', 0, 0, 4560000, 4530000],
  ['5 01 03 2 02', 'KEGIATAN KOORDINASI PERENCANAAN BIDANG PEREKONOMIAN DAN SDA', '5 01 03 2 02 01', 'Koordinasi Penyusunan Dokumen Perencanaan Pembangunan Daerah Bidang Perekonomian', '5 1 02 04 01 0001', 'Perjalanan Dinas Biasa', 'Penghematan Belanja', 0, 0, 15404000, 0],
  ['5 01 03 2 02', 'KEGIATAN KOORDINASI PERENCANAAN BIDANG PEREKONOMIAN DAN SDA', '5 01 03 2 02 01', 'Koordinasi Penyusunan Dokumen Perencanaan Pembangunan Daerah Bidang Perekonomian', '5 1 02 04 01 0003', 'Perjalanan Dinas Dalam Kota', 'DBH', 3780000, 3780000, 0, 0],

  ['5 01 03 2 02', 'KEGIATAN KOORDINASI PERENCANAAN BIDANG PEREKONOMIAN DAN SDA', '5 01 03 2 02 02', 'Asistensi Penyusunan Dokumen Perencanaan Pembangunan Perangkat Daerah Bidang Perekonomian', '5 1 02 01 01 0025', 'Kertas dan Cover', 'DBH', 183200, 183200, 183200, 183200],
  ['5 01 03 2 02', 'KEGIATAN KOORDINASI PERENCANAAN BIDANG PEREKONOMIAN DAN SDA', '5 01 03 2 02 02', 'Asistensi Penyusunan Dokumen Perencanaan Pembangunan Perangkat Daerah Bidang Perekonomian', '5 1 02 01 01 0052', 'Makanan dan Minuman Rapat', 'DBH', 3000000, 3000000, 3800000, 2250000],

  ['5 01 03 2 02', 'KEGIATAN KOORDINASI PERENCANAAN BIDANG PEREKONOMIAN DAN SDA', '5 01 03 2 02 03', 'Koordinasi Pelaksanaan Sinergitas dan Harmonisasi Perencanaan Pembangunan Daerah Bidang Perekonomian', '5 1 02 01 01 0024', 'ATK', 'DBH', 46260, 46260, 46260, 0],
  ['5 01 03 2 02', 'KEGIATAN KOORDINASI PERENCANAAN BIDANG PEREKONOMIAN DAN SDA', '5 01 03 2 02 03', 'Koordinasi Pelaksanaan Sinergitas dan Harmonisasi Perencanaan Pembangunan Daerah Bidang Perekonomian', '5 1 02 01 01 0025', 'Kertas dan Cover', 'DBH', 183200, 183200, 183200, 183200],
  ['5 01 03 2 02', 'KEGIATAN KOORDINASI PERENCANAAN BIDANG PEREKONOMIAN DAN SDA', '5 01 03 2 02 03', 'Koordinasi Pelaksanaan Sinergitas dan Harmonisasi Perencanaan Pembangunan Daerah Bidang Perekonomian', '5 1 02 01 01 0052', 'Makanan dan Minuman Rapat', 'DBH', 2100000, 2100000, 2100000, 1800000],
  ['5 01 03 2 02', 'KEGIATAN KOORDINASI PERENCANAAN BIDANG PEREKONOMIAN DAN SDA', '5 01 03 2 02 03', 'Koordinasi Pelaksanaan Sinergitas dan Harmonisasi Perencanaan Pembangunan Daerah Bidang Perekonomian', '5 1 02 04 01 0003', 'Perjalanan Dinas Dalam Kota', 'DBH', 2740000, 2740000, 2740000, 0],

  ['5 01 03 2 02', 'KEGIATAN KOORDINASI PERENCANAAN BIDANG PEREKONOMIAN DAN SDA', '5 01 03 2 02 04', 'Monitoring, Evaluasi dan Pelaporan Bidang Perekonomian', '5 1 02 01 01 0025', 'Kertas dan Cover', 'DBH', 166025, 166025, 166025, 0],
  ['5 01 03 2 02', 'KEGIATAN KOORDINASI PERENCANAAN BIDANG PEREKONOMIAN DAN SDA', '5 01 03 2 02 04', 'Monitoring, Evaluasi dan Pelaporan Bidang Perekonomian', '5 1 02 01 01 0052', 'Makanan dan Minuman Rapat', 'DBH', 1500000, 1500000, 1500000, 646025],
  ['5 01 03 2 02', 'KEGIATAN KOORDINASI PERENCANAAN BIDANG PEREKONOMIAN DAN SDA', '5 01 03 2 02 04', 'Monitoring, Evaluasi dan Pelaporan Bidang Perekonomian', '5 1 02 04 01 0001', 'Perjalanan Dinas Biasa', 'DBH', 7666000, 7666000, 7084000, 6296736],

  ['5 01 03 2 02', 'KEGIATAN KOORDINASI PERENCANAAN BIDANG PEREKONOMIAN DAN SDA', '5 01 03 2 02 05', 'Koordinasi Penyusunan Dokumen Perencanaan Pembangunan Daerah Bidang Sumber Daya Alam', '5 1 02 01 01 0026', 'Bahan Cetak', 'DBH', 87020, 87020, 87020, 0],
  ['5 01 03 2 02', 'KEGIATAN KOORDINASI PERENCANAAN BIDANG PEREKONOMIAN DAN SDA', '5 01 03 2 02 05', 'Koordinasi Penyusunan Dokumen Perencanaan Pembangunan Daerah Bidang Sumber Daya Alam', '5 1 02 01 01 0052', 'Makanan dan Minuman Rapat', 'DBH', 1500000, 1500000, 2000000, 0],
  ['5 01 03 2 02', 'KEGIATAN KOORDINASI PERENCANAAN BIDANG PEREKONOMIAN DAN SDA', '5 01 03 2 02 05', 'Koordinasi Penyusunan Dokumen Perencanaan Pembangunan Daerah Bidang Sumber Daya Alam', '5 1 02 04 01 0001', 'Perjalanan Dinas Biasa', 'DBH', 7434000, 7434000, 7434000, 0],

  ['5 01 03 2 02', 'KEGIATAN KOORDINASI PERENCANAAN BIDANG PEREKONOMIAN DAN SDA', '5 01 03 2 02 06', 'Asistensi Penyusunan Dokumen Perencanaan Pembangunan Perangkat Daerah Bidang Sumber Daya Alam', '5 1 02 01 01 0025', 'Kertas dan Cover', 'DBH', 70990, 70990, 70990, 70990],
  ['5 01 03 2 02', 'KEGIATAN KOORDINASI PERENCANAAN BIDANG PEREKONOMIAN DAN SDA', '5 01 03 2 02 06', 'Asistensi Penyusunan Dokumen Perencanaan Pembangunan Perangkat Daerah Bidang Sumber Daya Alam', '5 1 02 01 01 0029', 'Bahan Komputer', 'DBH', 50000, 50000, 50000, 50000],
  ['5 01 03 2 02', 'KEGIATAN KOORDINASI PERENCANAAN BIDANG PEREKONOMIAN DAN SDA', '5 01 03 2 02 06', 'Asistensi Penyusunan Dokumen Perencanaan Pembangunan Perangkat Daerah Bidang Sumber Daya Alam', '5 1 02 01 01 0052', 'Makanan dan Minuman Rapat', 'DBH', 1500000, 1500000, 1000000, 1000000],

  ['5 01 03 2 02', 'KEGIATAN KOORDINASI PERENCANAAN BIDANG PEREKONOMIAN DAN SDA', '5 01 03 2 02 07', 'Koordinasi Pelaksanaan Sinergitas dan Harmonisasi Perencanaan Pembangunan Daerah Bidang SDA', '5 1 02 01 01 0024', 'ATK', 'DBH', 92520, 92520, 92520, 92520],
  ['5 01 03 2 02', 'KEGIATAN KOORDINASI PERENCANAAN BIDANG PEREKONOMIAN DAN SDA', '5 01 03 2 02 07', 'Koordinasi Pelaksanaan Sinergitas dan Harmonisasi Perencanaan Pembangunan Daerah Bidang SDA', '5 1 02 01 01 0025', 'Kertas dan Cover', 'DBH', 145415, 145415, 145415, 145415],
  ['5 01 03 2 02', 'KEGIATAN KOORDINASI PERENCANAAN BIDANG PEREKONOMIAN DAN SDA', '5 01 03 2 02 07', 'Koordinasi Pelaksanaan Sinergitas dan Harmonisasi Perencanaan Pembangunan Daerah Bidang SDA', '5 1 02 01 01 0029', 'Bahan Komputer', 'DBH', 95000, 95000, 95000, 95000],
  ['5 01 03 2 02', 'KEGIATAN KOORDINASI PERENCANAAN BIDANG PEREKONOMIAN DAN SDA', '5 01 03 2 02 07', 'Koordinasi Pelaksanaan Sinergitas dan Harmonisasi Perencanaan Pembangunan Daerah Bidang SDA', '5 1 02 01 01 0052', 'Makanan dan Minuman Rapat', 'DBH', 3600000, 3600000, 3900000, 2640000],
  ['5 01 03 2 02', 'KEGIATAN KOORDINASI PERENCANAAN BIDANG PEREKONOMIAN DAN SDA', '5 01 03 2 02 07', 'Koordinasi Pelaksanaan Sinergitas dan Harmonisasi Perencanaan Pembangunan Daerah Bidang SDA', '5 1 02 04 01 0003', 'Perjalanan Dinas Dalam Kota', 'DBH', 2980000, 2980000, 2980000, 0],

  ['5 01 03 2 02', 'KEGIATAN KOORDINASI PERENCANAAN BIDANG PEREKONOMIAN DAN SDA', '5 01 03 2 02 08', 'Monitoring, Evaluasi dan Pelaporan Bidang Sumber Daya Alam', '5 1 02 01 01 0025', 'Kertas dan Cover', 'DBH', 162590, 162590, 162590, 74425],
  ['5 01 03 2 02', 'KEGIATAN KOORDINASI PERENCANAAN BIDANG PEREKONOMIAN DAN SDA', '5 01 03 2 02 08', 'Monitoring, Evaluasi dan Pelaporan Bidang Sumber Daya Alam', '5 1 02 01 01 0052', 'Makanan dan Minuman Rapat', 'DBH', 1500000, 1500000, 1200000, 1200000],
  ['5 01 03 2 02', 'KEGIATAN KOORDINASI PERENCANAAN BIDANG PEREKONOMIAN DAN SDA', '5 01 03 2 02 08', 'Monitoring, Evaluasi dan Pelaporan Bidang Sumber Daya Alam', '5 1 02 04 01 0001', 'Perjalanan Dinas Biasa', 'DBH', 7666000, 7666000, 5020000, 4743000],

  // Kegiatan 5 01 03 2 03
  ['5 01 03 2 03', 'KEGIATAN KOORDINASI PERENCANAAN BIDANG INFRASTRUKTUR DAN KEWILAYAHAN', '5 01 03 2 03 01', 'Koordinasi Penyusunan Dokumen Perencanaan Pembangunan Daerah Bidang Infrastruktur', '5 1 02 01 01 0024', 'ATK', 'DAU', 0, 0, 714460, 0],
  ['5 01 03 2 03', 'KEGIATAN KOORDINASI PERENCANAAN BIDANG INFRASTRUKTUR DAN KEWILAYAHAN', '5 01 03 2 03 01', 'Koordinasi Penyusunan Dokumen Perencanaan Pembangunan Daerah Bidang Infrastruktur', '5 1 02 01 01 0025', 'Kertas dan Cover', 'DBH', 183200, 0, 0, 0],
  ['5 01 03 2 03', 'KEGIATAN KOORDINASI PERENCANAAN BIDANG INFRASTRUKTUR DAN KEWILAYAHAN', '5 01 03 2 03 01', 'Koordinasi Penyusunan Dokumen Perencanaan Pembangunan Daerah Bidang Infrastruktur', '5 1 02 01 01 0025', 'Kertas dan Cover', 'DAU', 0, 0, 2198400, 0],
  ['5 01 03 2 03', 'KEGIATAN KOORDINASI PERENCANAAN BIDANG INFRASTRUKTUR DAN KEWILAYAHAN', '5 01 03 2 03 01', 'Koordinasi Penyusunan Dokumen Perencanaan Pembangunan Daerah Bidang Infrastruktur', '5 1 02 01 01 0029', 'Bahan Komputer', 'DAU', 0, 0, 2100000, 0],
  ['5 01 03 2 03', 'KEGIATAN KOORDINASI PERENCANAAN BIDANG INFRASTRUKTUR DAN KEWILAYAHAN', '5 01 03 2 03 01', 'Koordinasi Penyusunan Dokumen Perencanaan Pembangunan Daerah Bidang Infrastruktur', '5 1 02 04 01 0001', 'Perjalanan Dinas Biasa', 'DBH', 7666000, 7666000, 7666000, 0],

  ['5 01 03 2 03', 'KEGIATAN KOORDINASI PERENCANAAN BIDANG INFRASTRUKTUR DAN KEWILAYAHAN', '5 01 03 2 03 02', 'Asistensi Penyusunan Dokumen Perencanaan Pembangunan Perangkat Daerah Bidang Infrastruktur', '5 1 02 01 01 0025', 'Kertas dan Cover', 'DBH', 91600, 0, 0, 0],
  ['5 01 03 2 03', 'KEGIATAN KOORDINASI PERENCANAAN BIDANG INFRASTRUKTUR DAN KEWILAYAHAN', '5 01 03 2 03 02', 'Asistensi Penyusunan Dokumen Perencanaan Pembangunan Perangkat Daerah Bidang Infrastruktur', '5 1 02 01 01 0026', 'Bahan Cetak', 'DBH', 536001, 0, 0, 0],
  ['5 01 03 2 03', 'KEGIATAN KOORDINASI PERENCANAAN BIDANG INFRASTRUKTUR DAN KEWILAYAHAN', '5 01 03 2 03 02', 'Asistensi Penyusunan Dokumen Perencanaan Pembangunan Perangkat Daerah Bidang Infrastruktur', '5 1 02 01 01 0052', 'Makanan dan Minuman Rapat', 'DBH', 3700000, 3700000, 3700000, 3675000],

  ['5 01 03 2 03', 'KEGIATAN KOORDINASI PERENCANAAN BIDANG INFRASTRUKTUR DAN KEWILAYAHAN', '5 01 03 2 03 03', 'Koordinasi Pelaksanaan Sinergitas dan Harmonisasi Perencanaan Pembangunan Daerah Bidang Infrastruktur', '5 1 02 01 01 0024', 'ATK', 'Penghematan Belanja', 0, 0, 311484, 0],
  ['5 01 03 2 03', 'KEGIATAN KOORDINASI PERENCANAAN BIDANG INFRASTRUKTUR DAN KEWILAYAHAN', '5 01 03 2 03 03', 'Koordinasi Pelaksanaan Sinergitas dan Harmonisasi Perencanaan Pembangunan Daerah Bidang Infrastruktur', '5 1 02 01 01 0025', 'Kertas dan Cover', 'DBH', 183200, 91600, 91600, 91600],
  ['5 01 03 2 03', 'KEGIATAN KOORDINASI PERENCANAAN BIDANG INFRASTRUKTUR DAN KEWILAYAHAN', '5 01 03 2 03 03', 'Koordinasi Pelaksanaan Sinergitas dan Harmonisasi Perencanaan Pembangunan Daerah Bidang Infrastruktur', '5 1 02 01 01 0025', 'Kertas dan Cover', 'Penghematan Belanja', 0, 0, 366400, 0],
  ['5 01 03 2 03', 'KEGIATAN KOORDINASI PERENCANAAN BIDANG INFRASTRUKTUR DAN KEWILAYAHAN', '5 01 03 2 03 03', 'Koordinasi Pelaksanaan Sinergitas dan Harmonisasi Perencanaan Pembangunan Daerah Bidang Infrastruktur', '5 1 02 01 01 0052', 'Makanan dan Minuman Rapat', 'Penghematan Belanja', 1800000, 1800000, 9600000, 4725000],
  ['5 01 03 2 03', 'KEGIATAN KOORDINASI PERENCANAAN BIDANG INFRASTRUKTUR DAN KEWILAYAHAN', '5 01 03 2 03 03', 'Koordinasi Pelaksanaan Sinergitas dan Harmonisasi Perencanaan Pembangunan Daerah Bidang Infrastruktur', '5 1 02 04 01 0003', 'Perjalanan Dinas Dalam Kota', 'Penghematan Belanja', 3420000, 3420000, 9720000, 0],

  ['5 01 03 2 03', 'KEGIATAN KOORDINASI PERENCANAAN BIDANG INFRASTRUKTUR DAN KEWILAYAHAN', '5 01 03 2 03 04', 'Monitoring, Evaluasi dan Pelaporan Bidang Infrastruktur', '5 1 02 01 01 0025', 'Kertas dan Cover', 'DBH', 91600, 91600, 91600, 91600],
  ['5 01 03 2 03', 'KEGIATAN KOORDINASI PERENCANAAN BIDANG INFRASTRUKTUR DAN KEWILAYAHAN', '5 01 03 2 03 04', 'Monitoring, Evaluasi dan Pelaporan Bidang Infrastruktur', '5 1 02 01 01 0025', 'Kertas dan Cover', 'Penghematan Belanja', 0, 0, 91600, 0],
  ['5 01 03 2 03', 'KEGIATAN KOORDINASI PERENCANAAN BIDANG INFRASTRUKTUR DAN KEWILAYAHAN', '5 01 03 2 03 04', 'Monitoring, Evaluasi dan Pelaporan Bidang Infrastruktur', '5 1 02 02 01 0071', 'Belanja Lembur', 'Penghematan Belanja', 0, 0, 4500000, 4500000],
  ['5 01 03 2 03', 'KEGIATAN KOORDINASI PERENCANAAN BIDANG INFRASTRUKTUR DAN KEWILAYAHAN', '5 01 03 2 03 04', 'Monitoring, Evaluasi dan Pelaporan Bidang Infrastruktur', '5 1 02 04 01 0001', 'Perjalanan Dinas Biasa', 'DBH', 13264000, 13264000, 13264000, 12375072],
  ['5 01 03 2 03', 'KEGIATAN KOORDINASI PERENCANAAN BIDANG INFRASTRUKTUR DAN KEWILAYAHAN', '5 01 03 2 03 04', 'Monitoring, Evaluasi dan Pelaporan Bidang Infrastruktur', '5 1 02 04 01 0001', 'Perjalanan Dinas Biasa', 'Penghematan Belanja', 0, 0, 15404000, 0],

  ['5 01 03 2 03', 'KEGIATAN KOORDINASI PERENCANAAN BIDANG INFRASTRUKTUR DAN KEWILAYAHAN', '5 01 03 2 03 05', 'Koordinasi Penyusunan Dokumen Perencanaan Pembangunan Daerah Bidang Kewilayahan', '5 1 02 01 01 0026', 'Bahan Cetak', '-', 606850, 0, 0, 0],
  ['5 01 03 2 03', 'KEGIATAN KOORDINASI PERENCANAAN BIDANG INFRASTRUKTUR DAN KEWILAYAHAN', '5 01 03 2 03 05', 'Koordinasi Penyusunan Dokumen Perencanaan Pembangunan Daerah Bidang Kewilayahan', '5 1 02 01 01 0052', 'Makanan dan Minuman Rapat', 'DBH', 1800000, 1800000, 1800000, 1800000],
  ['5 01 03 2 03', 'KEGIATAN KOORDINASI PERENCANAAN BIDANG INFRASTRUKTUR DAN KEWILAYAHAN', '5 01 03 2 03 05', 'Koordinasi Penyusunan Dokumen Perencanaan Pembangunan Daerah Bidang Kewilayahan', '5 1 02 04 01 0001', 'Perjalanan Dinas Biasa', 'DBH', 7550000, 7550000, 7550000, 860000],

  ['5 01 03 2 03', 'KEGIATAN KOORDINASI PERENCANAAN BIDANG INFRASTRUKTUR DAN KEWILAYAHAN', '5 01 03 2 03 06', 'Asistensi Penyusunan Dokumen Perencanaan Pembangunan Perangkat Daerah Bidang Kewilayahan', '5 1 02 01 01 0026', 'Bahan Cetak', '-', 320000, 0, 0, 0],
  ['5 01 03 2 03', 'KEGIATAN KOORDINASI PERENCANAAN BIDANG INFRASTRUKTUR DAN KEWILAYAHAN', '5 01 03 2 03 06', 'Asistensi Penyusunan Dokumen Perencanaan Pembangunan Perangkat Daerah Bidang Kewilayahan', '5 1 02 01 01 0052', 'Makanan dan Minuman Rapat', 'DBH', 1800000, 1800000, 1800000, 1350000],

  ['5 01 03 2 03', 'KEGIATAN KOORDINASI PERENCANAAN BIDANG INFRASTRUKTUR DAN KEWILAYAHAN', '5 01 03 2 03 07', 'Koordinasi Pelaksanaan Sinergitas dan Harmonisasi Perencanaan Pembangunan Daerah Bidang Kewilayahan', '5 1 02 01 01 0029', 'Bahan Komputer', '-', 257000, 0, 0, 0],
  ['5 01 03 2 03', 'KEGIATAN KOORDINASI PERENCANAAN BIDANG INFRASTRUKTUR DAN KEWILAYAHAN', '5 01 03 2 03 07', 'Koordinasi Pelaksanaan Sinergitas dan Harmonisasi Perencanaan Pembangunan Daerah Bidang Kewilayahan', '5 1 02 01 01 0052', 'Makanan dan Minuman Rapat', 'DBH', 1500000, 1500000, 1500000, 0],
  ['5 01 03 2 03', 'KEGIATAN KOORDINASI PERENCANAAN BIDANG INFRASTRUKTUR DAN KEWILAYAHAN', '5 01 03 2 03 07', 'Koordinasi Pelaksanaan Sinergitas dan Harmonisasi Perencanaan Pembangunan Daerah Bidang Kewilayahan', '5 1 02 04 01 0003', 'Perjalanan Dinas Dalam Kota', 'DBH', 3420000, 3420000, 3420000, 0],

  ['5 01 03 2 03', 'KEGIATAN KOORDINASI PERENCANAAN BIDANG INFRASTRUKTUR DAN KEWILAYAHAN', '5 01 03 2 03 08', 'Monitoring, Evaluasi dan Pelaporan Bidang Kewilayahan', '5 1 02 01 01 0024', 'ATK', 'DAU', 0, 0, 35980, 0],
  ['5 01 03 2 03', 'KEGIATAN KOORDINASI PERENCANAAN BIDANG INFRASTRUKTUR DAN KEWILAYAHAN', '5 01 03 2 03 08', 'Monitoring, Evaluasi dan Pelaporan Bidang Kewilayahan', '5 1 02 01 01 0029', 'Bahan Komputer', 'DBH', 203750, 203750, 203750, 203000],
  ['5 01 03 2 03', 'KEGIATAN KOORDINASI PERENCANAAN BIDANG INFRASTRUKTUR DAN KEWILAYAHAN', '5 01 03 2 03 08', 'Monitoring, Evaluasi dan Pelaporan Bidang Kewilayahan', '5 1 02 02 01 0071', 'Belanja Lembur', 'Penghematan Belanja', 0, 0, 4560000, 4542000],
  ['5 01 03 2 03', 'KEGIATAN KOORDINASI PERENCANAAN BIDANG INFRASTRUKTUR DAN KEWILAYAHAN', '5 01 03 2 03 08', 'Monitoring, Evaluasi dan Pelaporan Bidang Kewilayahan', '5 1 02 04 01 0001', 'Perjalanan Dinas Biasa', 'DBH', 12401000, 12401000, 11889000, 10829572],
  ['5 01 03 2 03', 'KEGIATAN KOORDINASI PERENCANAAN BIDANG INFRASTRUKTUR DAN KEWILAYAHAN', '5 01 03 2 03 08', 'Monitoring, Evaluasi dan Pelaporan Bidang Kewilayahan', '5 1 02 04 01 0001', 'Perjalanan Dinas Biasa', 'Penghematan Belanja', 0, 0, 15216000, 0],
  ['5 01 03 2 03', 'KEGIATAN KOORDINASI PERENCANAAN BIDANG INFRASTRUKTUR DAN KEWILAYAHAN', '5 01 03 2 03 08', 'Monitoring, Evaluasi dan Pelaporan Bidang Kewilayahan', '5 1 02 04 01 0001', 'Perjalanan Dinas Biasa', 'DAU', 0, 0, 700000, 0],
];

// Program 5 05 02 — PROGRAM PENELITIAN DAN PENGEMBANGAN DAERAH
const P4_ROWS: CompactRow[] = [
  ['5 05 02 2 03', 'KEGIATAN PENELITIAN DAN PENGEMBANGAN BIDANG EKONOMI DAN PEMBANGUNAN', '5 05 02 2 03 04', 'Penelitian dan Pengembangan Pertanian, Perkebunan dan Pangan', '5 1 02 01 01 0024', 'ATK', 'DAU', 110000, 132000, 132000, 0],
  ['5 05 02 2 03', 'KEGIATAN PENELITIAN DAN PENGEMBANGAN BIDANG EKONOMI DAN PEMBANGUNAN', '5 05 02 2 03 04', 'Penelitian dan Pengembangan Pertanian, Perkebunan dan Pangan', '5 1 02 01 01 0024', 'ATK', 'DBH', 736340, 736340, 736340, 0],
  ['5 05 02 2 03', 'KEGIATAN PENELITIAN DAN PENGEMBANGAN BIDANG EKONOMI DAN PEMBANGUNAN', '5 05 02 2 03 04', 'Penelitian dan Pengembangan Pertanian, Perkebunan dan Pangan', '5 1 02 01 01 0025', 'Kertas dan Cover', 'DBH', 1396900, 1396900, 1396900, 0],
  ['5 05 02 2 03', 'KEGIATAN PENELITIAN DAN PENGEMBANGAN BIDANG EKONOMI DAN PEMBANGUNAN', '5 05 02 2 03 04', 'Penelitian dan Pengembangan Pertanian, Perkebunan dan Pangan', '5 1 02 01 01 0026', 'Bahan Cetak', 'DBH', 6363140, 6363140, 6363140, 0],
  ['5 05 02 2 03', 'KEGIATAN PENELITIAN DAN PENGEMBANGAN BIDANG EKONOMI DAN PEMBANGUNAN', '5 05 02 2 03 04', 'Penelitian dan Pengembangan Pertanian, Perkebunan dan Pangan', '5 1 02 01 01 0029', 'Bahan Komputer', 'DBH', 475000, 475000, 475000, 0],
  ['5 05 02 2 03', 'KEGIATAN PENELITIAN DAN PENGEMBANGAN BIDANG EKONOMI DAN PEMBANGUNAN', '5 05 02 2 03 04', 'Penelitian dan Pengembangan Pertanian, Perkebunan dan Pangan', '5 1 02 02 01 0003', 'Honorarium Narasumber', 'DBH', 61200000, 20400000, 20400000, 0],
  ['5 05 02 2 03', 'KEGIATAN PENELITIAN DAN PENGEMBANGAN BIDANG EKONOMI DAN PEMBANGUNAN', '5 05 02 2 03 04', 'Penelitian dan Pengembangan Pertanian, Perkebunan dan Pangan', '5 1 02 02 01 0071', 'Belanja Lembur', 'DBH', 0, 21610415, 21610415, 8424000],
  ['5 05 02 2 03', 'KEGIATAN PENELITIAN DAN PENGEMBANGAN BIDANG EKONOMI DAN PEMBANGUNAN', '5 05 02 2 03 04', 'Penelitian dan Pengembangan Pertanian, Perkebunan dan Pangan', '5 1 02 04 01 0001', 'Perjalanan Dinas Biasa', 'Penghematan Belanja', 0, 0, 51956000, 0],
  ['5 05 02 2 03', 'KEGIATAN PENELITIAN DAN PENGEMBANGAN BIDANG EKONOMI DAN PEMBANGUNAN', '5 05 02 2 03 04', 'Penelitian dan Pengembangan Pertanian, Perkebunan dan Pangan', '5 1 02 04 01 0003', 'Perjalanan Dinas Dalam Kota', 'DBH', 20400000, 21420000, 0, 0],
];

const INITIAL_ITEMS: RekeningItem[] = [
  ...buildItems('5 01 01', P1_ROWS),
  ...buildItems('5 01 02', P2_ROWS),
  ...buildItems('5 01 03', P3_ROWS),
  ...buildItems('5 05 02', P4_ROWS),
];

export const OFFICIAL_CASH_RECONCILIATION: CashReconciliation = {
  penerimaanSp2d: 3226470508,
  pajakPpn: 9241560,
  pajakPph21: 8864885,
  pajakPph22: 659784,
  pajakPph23: 3061279,
  lainLainCatering: 11240300,
  cpPenerimaan: 0,
  jumlahPenerimaan: 3259538316,
  pengeluaranSpj: 3226394256,
  penyetoranPpn: 9241560,
  penyetoranPph21: 8864885,
  penyetoranPph22: 659784,
  penyetoranPph23: 3061279,
  penyetoranCatering: 11240300,
  cpPengeluaran: 0,
  uyhd: 0,
  jumlahPengeluaran: 3259462064,
  saldoKas: 76252,
  penggunaAnggaranNama: 'HILDEGARDIS M. KASI, S.IP., MPA',
  penggunaAnggaranNip: '197607152003122012',
};

const totalPerubahan = INITIAL_ITEMS.reduce((acc, item) => acc + item.anggaranPerubahan, 0);
const totalRealisasi = INITIAL_ITEMS.reduce((acc, item) => acc + item.realisasiSpj, 0);

export const INITIAL_SNAPSHOT: BudgetSnapshot = {
  id: 'snap-2026-aktif',
  tahunAnggaran: 2026,
  periodeLabel: 'Tahun Berjalan 2026',
  bulanPelaporan: 11,
  triwulan: 'TW4',
  sumberBerkas: 'PENGESAHAN KEUANGAN.pdf (Kertas Kerja LPJ Bendahara Pengeluaran)',
  tanggalDiperbarui: '2026-11-27T08:00:00.000Z',
  diperbaruiOleh: 'Ernesta Bay Wea, SE',
  catatan:
    'Data awal dimuat dari Kertas Kerja Pengesahan Keuangan BAPPERIDA Kabupaten Nagekeo Tahun Anggaran 2026.',
  items: INITIAL_ITEMS,
  quarterlyHistorisLengkap: false,
  quarterlyData: [
    {
      triwulan: 'TW1',
      label: 'Triwulan I',
      rentangBulan: 'Januari – Maret',
      paguTarget: Math.round(totalPerubahan * 0.25),
      realisasiBulanBerjalan: null,
      realisasiKumulatif: null,
      tervalidasi: false,
    },
    {
      triwulan: 'TW2',
      label: 'Triwulan II',
      rentangBulan: 'April – Juni',
      paguTarget: Math.round(totalPerubahan * 0.25),
      realisasiBulanBerjalan: null,
      realisasiKumulatif: null,
      tervalidasi: false,
    },
    {
      triwulan: 'TW3',
      label: 'Triwulan III',
      rentangBulan: 'Juli – September',
      paguTarget: Math.round(totalPerubahan * 0.25),
      realisasiBulanBerjalan: null,
      realisasiKumulatif: null,
      tervalidasi: false,
    },
    {
      triwulan: 'TW4',
      label: 'Triwulan IV',
      rentangBulan: 'Oktober – Desember',
      paguTarget: totalPerubahan,
      realisasiBulanBerjalan: null,
      realisasiKumulatif: totalRealisasi,
      tervalidasi: true,
    },
  ],
  cashReconciliation: OFFICIAL_CASH_RECONCILIATION,
};

export const INITIAL_IMPORT_HISTORY: ImportHistoryEntry[] = [
  {
    id: 'imp-initial-2026',
    snapshotId: INITIAL_SNAPSHOT.id,
    namaFile: 'PENGESAHAN KEUANGAN.pdf (Kertas Kerja LPJ 2026)',
    ukuranFileBytes: 428544,
    tahunAnggaran: 2026,
    periodeLabel: 'Tahun Berjalan 2026',
    tanggalImpor: '2026-11-27T08:00:00.000Z',
    olehNama: 'Ernesta Bay Wea, SE',
    olehJabatan: 'Bendahara Pengeluaran / Pengelola Keuangan',
    jumlahBarisValid: INITIAL_ITEMS.length,
    jumlahPeringatan: 0,
    totalPagu: totalPerubahan,
    totalRealisasi: totalRealisasi,
    diff: {
      itemBaru: INITIAL_ITEMS.length,
      itemBerubah: 0,
      itemTidakBerubah: 0,
      itemHilang: 0,
      selisihPagu: totalPerubahan,
      selisihRealisasi: totalRealisasi,
      detailPerubahan: [],
    },
    catatan: 'Pemuatan baseline kertas kerja resmi pengesahan keuangan BAPPERIDA Kabupaten Nagekeo Tahun Anggaran 2026.',
  },
];

import {
  AppSettings,
  BudgetPhase,
  BudgetSnapshot,
  KegiatanSummary,
  KegiatanWarningItem,
  KegiatanWarningSummary,
  ProgramSummary,
  RealizationStatus,
  RekeningItem,
  SnapshotDiffSummary,
  SubkegiatanSummary,
} from '../types/budget';
import { OFFICIAL_PROGRAM_NAMES, OFFICIAL_PROGRAM_ORDER } from '../config/appConfig';

export function getPaguByPhase(item: RekeningItem, phase: BudgetPhase): number {
  switch (phase) {
    case 'induk':
      return item.anggaranInduk;
    case 'pergeseran2':
      return item.anggaranPergeseran2;
    case 'perubahan':
    default:
      return item.anggaranPerubahan;
  }
}

export function calculatePersentase(realisasi: number, pagu: number): number {
  if (pagu <= 0) return 0;
  return (realisasi / pagu) * 100;
}

export function getRealizationStatus(
  realisasi: number,
  pagu: number,
  ambangBaik = 75,
): RealizationStatus {
  if (realisasi <= 0) return 'belum';
  const pct = calculatePersentase(realisasi, pagu);
  if (pct >= ambangBaik) return 'baik';
  return 'rendah';
}

export function getStatusLabel(status: RealizationStatus): string {
  switch (status) {
    case 'belum':
      return 'Belum Terealisasi';
    case 'rendah':
      return 'Realisasi Rendah';
    case 'baik':
      return 'Realisasi Baik';
  }
}

export interface GlobalTotalsSummary {
  anggaranInduk: number;
  anggaranPergeseran2: number;
  anggaranPerubahan: number;
  paguAktif: number;
  realisasi: number;
  sisa: number;
  persentase: number;
  jumlahProgram: number;
  jumlahKegiatan: number;
  jumlahSubkegiatan: number;
  jumlahRekening: number;
}

export function summarizeGlobals(
  items: RekeningItem[],
  phase: BudgetPhase,
): GlobalTotalsSummary {
  let anggaranInduk = 0;
  let anggaranPergeseran2 = 0;
  let anggaranPerubahan = 0;
  let paguAktif = 0;
  let realisasi = 0;

  const programs = new Set<string>();
  const kegiatans = new Set<string>();
  const subkegiatans = new Set<string>();

  for (const item of items) {
    anggaranInduk += item.anggaranInduk;
    anggaranPergeseran2 += item.anggaranPergeseran2;
    anggaranPerubahan += item.anggaranPerubahan;
    paguAktif += getPaguByPhase(item, phase);
    realisasi += item.realisasiSpj;

    programs.add(item.programKode);
    kegiatans.add(item.kegiatanKode);
    subkegiatans.add(item.subKegiatanKode);
  }

  return {
    anggaranInduk,
    anggaranPergeseran2,
    anggaranPerubahan,
    paguAktif,
    realisasi,
    sisa: paguAktif - realisasi,
    persentase: calculatePersentase(realisasi, paguAktif),
    jumlahProgram: programs.size,
    jumlahKegiatan: kegiatans.size,
    jumlahSubkegiatan: subkegiatans.size,
    jumlahRekening: items.length,
  };
}

export function summarizePrograms(
  items: RekeningItem[],
  phase: BudgetPhase,
): ProgramSummary[] {
  const map = new Map<
    string,
    {
      kode: string;
      nama: string;
      anggaranInduk: number;
      anggaranPergeseran2: number;
      anggaranPerubahan: number;
      paguAktif: number;
      realisasi: number;
      kegSet: Set<string>;
      subSet: Set<string>;
      count: number;
    }
  >();

  for (const item of items) {
    const existing = map.get(item.programKode);
    const paguItem = getPaguByPhase(item, phase);
    if (!existing) {
      map.set(item.programKode, {
        kode: item.programKode,
        nama: OFFICIAL_PROGRAM_NAMES[item.programKode] || item.programNama,
        anggaranInduk: item.anggaranInduk,
        anggaranPergeseran2: item.anggaranPergeseran2,
        anggaranPerubahan: item.anggaranPerubahan,
        paguAktif: paguItem,
        realisasi: item.realisasiSpj,
        kegSet: new Set([item.kegiatanKode]),
        subSet: new Set([item.subKegiatanKode]),
        count: 1,
      });
    } else {
      existing.anggaranInduk += item.anggaranInduk;
      existing.anggaranPergeseran2 += item.anggaranPergeseran2;
      existing.anggaranPerubahan += item.anggaranPerubahan;
      existing.paguAktif += paguItem;
      existing.realisasi += item.realisasiSpj;
      existing.kegSet.add(item.kegiatanKode);
      existing.subSet.add(item.subKegiatanKode);
      existing.count += 1;
    }
  }

  const list: ProgramSummary[] = Array.from(map.values()).map((entry) => ({
    kode: entry.kode,
    nama: entry.nama,
    anggaranInduk: entry.anggaranInduk,
    anggaranPergeseran2: entry.anggaranPergeseran2,
    anggaranPerubahan: entry.anggaranPerubahan,
    paguAktif: entry.paguAktif,
    realisasi: entry.realisasi,
    sisa: entry.paguAktif - entry.realisasi,
    persentase: calculatePersentase(entry.realisasi, entry.paguAktif),
    jumlahKegiatan: entry.kegSet.size,
    jumlahSubkegiatan: entry.subSet.size,
    jumlahRekening: entry.count,
  }));

  list.sort((a, b) => {
    const idxA = OFFICIAL_PROGRAM_ORDER.indexOf(a.kode);
    const idxB = OFFICIAL_PROGRAM_ORDER.indexOf(b.kode);
    if (idxA !== -1 && idxB !== -1) return idxA - idxB;
    if (idxA !== -1) return -1;
    if (idxB !== -1) return 1;
    return a.kode.localeCompare(b.kode);
  });

  return list;
}

export function summarizeKegiatan(
  items: RekeningItem[],
  phase: BudgetPhase,
  ambangBaik = 75,
): KegiatanSummary[] {
  const map = new Map<
    string,
    {
      kode: string;
      nama: string;
      programKode: string;
      programNama: string;
      anggaranInduk: number;
      anggaranPergeseran2: number;
      anggaranPerubahan: number;
      paguAktif: number;
      realisasi: number;
      subSet: Set<string>;
    }
  >();

  for (const item of items) {
    const paguItem = getPaguByPhase(item, phase);
    const existing = map.get(item.kegiatanKode);
    if (!existing) {
      map.set(item.kegiatanKode, {
        kode: item.kegiatanKode,
        nama: item.kegiatanNama,
        programKode: item.programKode,
        programNama: OFFICIAL_PROGRAM_NAMES[item.programKode] || item.programNama,
        anggaranInduk: item.anggaranInduk,
        anggaranPergeseran2: item.anggaranPergeseran2,
        anggaranPerubahan: item.anggaranPerubahan,
        paguAktif: paguItem,
        realisasi: item.realisasiSpj,
        subSet: new Set([item.subKegiatanKode]),
      });
    } else {
      existing.anggaranInduk += item.anggaranInduk;
      existing.anggaranPergeseran2 += item.anggaranPergeseran2;
      existing.anggaranPerubahan += item.anggaranPerubahan;
      existing.paguAktif += paguItem;
      existing.realisasi += item.realisasiSpj;
      existing.subSet.add(item.subKegiatanKode);
    }
  }

  return Array.from(map.values())
    .map((entry) => ({
      kode: entry.kode,
      nama: entry.nama,
      programKode: entry.programKode,
      programNama: entry.programNama,
      anggaranInduk: entry.anggaranInduk,
      anggaranPergeseran2: entry.anggaranPergeseran2,
      anggaranPerubahan: entry.anggaranPerubahan,
      paguAktif: entry.paguAktif,
      realisasi: entry.realisasi,
      sisa: entry.paguAktif - entry.realisasi,
      persentase: calculatePersentase(entry.realisasi, entry.paguAktif),
      jumlahSubkegiatan: entry.subSet.size,
      status: getRealizationStatus(entry.realisasi, entry.paguAktif, ambangBaik),
    }))
    .sort((a, b) => a.kode.localeCompare(b.kode));
}

export function summarizeSubkegiatan(
  items: RekeningItem[],
  phase: BudgetPhase,
  ambangBaik = 75,
): SubkegiatanSummary[] {
  const map = new Map<
    string,
    {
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
      rekeningItems: RekeningItem[];
    }
  >();

  for (const item of items) {
    const paguItem = getPaguByPhase(item, phase);
    const existing = map.get(item.subKegiatanKode);
    if (!existing) {
      map.set(item.subKegiatanKode, {
        kode: item.subKegiatanKode,
        nama: item.subKegiatanNama,
        kegiatanKode: item.kegiatanKode,
        kegiatanNama: item.kegiatanNama,
        programKode: item.programKode,
        programNama: OFFICIAL_PROGRAM_NAMES[item.programKode] || item.programNama,
        anggaranInduk: item.anggaranInduk,
        anggaranPergeseran2: item.anggaranPergeseran2,
        anggaranPerubahan: item.anggaranPerubahan,
        paguAktif: paguItem,
        realisasi: item.realisasiSpj,
        rekeningItems: [item],
      });
    } else {
      existing.anggaranInduk += item.anggaranInduk;
      existing.anggaranPergeseran2 += item.anggaranPergeseran2;
      existing.anggaranPerubahan += item.anggaranPerubahan;
      existing.paguAktif += paguItem;
      existing.realisasi += item.realisasiSpj;
      existing.rekeningItems.push(item);
    }
  }

  return Array.from(map.values())
    .map((entry) => ({
      kode: entry.kode,
      nama: entry.nama,
      kegiatanKode: entry.kegiatanKode,
      kegiatanNama: entry.kegiatanNama,
      programKode: entry.programKode,
      programNama: entry.programNama,
      anggaranInduk: entry.anggaranInduk,
      anggaranPergeseran2: entry.anggaranPergeseran2,
      anggaranPerubahan: entry.anggaranPerubahan,
      paguAktif: entry.paguAktif,
      realisasi: entry.realisasi,
      sisa: entry.paguAktif - entry.realisasi,
      persentase: calculatePersentase(entry.realisasi, entry.paguAktif),
      status: getRealizationStatus(entry.realisasi, entry.paguAktif, ambangBaik),
      rekeningItems: entry.rekeningItems,
    }))
    .sort((a, b) => a.kode.localeCompare(b.kode));
}

export interface SumberDanaSummary {
  sumberDana: string;
  paguAktif: number;
  realisasi: number;
  sisa: number;
  persentase: number;
  jumlahRekening: number;
}

export function summarizeBySumberDana(
  items: RekeningItem[],
  phase: BudgetPhase,
): SumberDanaSummary[] {
  const map = new Map<string, { pagu: number; realisasi: number; count: number }>();
  for (const item of items) {
    const key = item.sumberDana || 'Tanpa Keterangan';
    const pagu = getPaguByPhase(item, phase);
    const existing = map.get(key);
    if (!existing) {
      map.set(key, { pagu, realisasi: item.realisasiSpj, count: 1 });
    } else {
      existing.pagu += pagu;
      existing.realisasi += item.realisasiSpj;
      existing.count += 1;
    }
  }
  return Array.from(map.entries())
    .map(([sumberDana, v]) => ({
      sumberDana,
      paguAktif: v.pagu,
      realisasi: v.realisasi,
      sisa: v.pagu - v.realisasi,
      persentase: calculatePersentase(v.realisasi, v.pagu),
      jumlahRekening: v.count,
    }))
    .sort((a, b) => b.paguAktif - a.paguAktif);
}

export interface KategoriBelanjaSummary {
  kategoriKode: string;
  kategoriNama: string;
  paguAktif: number;
  realisasi: number;
  sisa: number;
  persentase: number;
  jumlahRekening: number;
}

export function summarizeByKategoriBelanja(
  items: RekeningItem[],
  phase: BudgetPhase,
): KategoriBelanjaSummary[] {
  const map = new Map<
    string,
    { kode: string; nama: string; pagu: number; realisasi: number; count: number }
  >();
  for (const item of items) {
    const pagu = getPaguByPhase(item, phase);
    const existing = map.get(item.kategoriKode);
    if (!existing) {
      map.set(item.kategoriKode, {
        kode: item.kategoriKode,
        nama: item.kategoriNama,
        pagu,
        realisasi: item.realisasiSpj,
        count: 1,
      });
    } else {
      existing.pagu += pagu;
      existing.realisasi += item.realisasiSpj;
      existing.count += 1;
    }
  }
  return Array.from(map.values())
    .map((v) => ({
      kategoriKode: v.kode,
      kategoriNama: v.nama,
      paguAktif: v.pagu,
      realisasi: v.realisasi,
      sisa: v.pagu - v.realisasi,
      persentase: calculatePersentase(v.realisasi, v.pagu),
      jumlahRekening: v.count,
    }))
    .sort((a, b) => a.kategoriKode.localeCompare(b.kategoriKode));
}

function buildCompositeKey(item: RekeningItem): string {
  return `${item.subKegiatanKode}::${item.rekeningKode}::${item.uraian.toLowerCase()}::${item.sumberDana.toLowerCase()}`;
}

export function computeSnapshotDiff(
  oldSnapshot: BudgetSnapshot | undefined,
  newItems: RekeningItem[],
  phase: BudgetPhase,
): SnapshotDiffSummary {
  if (!oldSnapshot) {
    const paguBaru = newItems.reduce((acc, i) => acc + getPaguByPhase(i, phase), 0);
    const realBaru = newItems.reduce((acc, i) => acc + i.realisasiSpj, 0);
    return {
      itemBaru: newItems.length,
      itemBerubah: 0,
      itemTidakBerubah: 0,
      itemHilang: 0,
      selisihPagu: paguBaru,
      selisihRealisasi: realBaru,
      detailPerubahan: [],
    };
  }

  const oldMap = new Map<string, RekeningItem>();
  for (const item of oldSnapshot.items) {
    oldMap.set(buildCompositeKey(item), item);
  }

  const newMap = new Map<string, RekeningItem>();
  for (const item of newItems) {
    newMap.set(buildCompositeKey(item), item);
  }

  let itemBaru = 0;
  let itemBerubah = 0;
  let itemTidakBerubah = 0;
  let itemHilang = 0;
  let totalPaguLama = 0;
  let totalPaguBaru = 0;
  let totalRealLama = 0;
  let totalRealBaru = 0;

  const detailPerubahan: SnapshotDiffSummary['detailPerubahan'] = [];

  for (const item of oldSnapshot.items) {
    totalPaguLama += getPaguByPhase(item, phase);
    totalRealLama += item.realisasiSpj;
  }

  for (const [key, itemBaruObj] of newMap.entries()) {
    const paguBaru = getPaguByPhase(itemBaruObj, phase);
    const realBaru = itemBaruObj.realisasiSpj;
    totalPaguBaru += paguBaru;
    totalRealBaru += realBaru;

    const prev = oldMap.get(key);
    if (!prev) {
      itemBaru += 1;
      detailPerubahan.push({
        key,
        uraian: itemBaruObj.uraian,
        subKegiatanNama: itemBaruObj.subKegiatanNama,
        statusPerubahan: 'baru',
        paguLama: 0,
        paguBaru,
        realisasiLama: 0,
        realisasiBaru: realBaru,
      });
    } else {
      const paguLama = getPaguByPhase(prev, phase);
      const realLama = prev.realisasiSpj;
      if (paguLama !== paguBaru || realLama !== realBaru) {
        itemBerubah += 1;
        detailPerubahan.push({
          key,
          uraian: itemBaruObj.uraian,
          subKegiatanNama: itemBaruObj.subKegiatanNama,
          statusPerubahan: 'berubah',
          paguLama,
          paguBaru,
          realisasiLama: realLama,
          realisasiBaru: realBaru,
        });
      } else {
        itemTidakBerubah += 1;
      }
    }
  }

  for (const [key, itemLamaObj] of oldMap.entries()) {
    if (!newMap.has(key)) {
      itemHilang += 1;
      detailPerubahan.push({
        key,
        uraian: itemLamaObj.uraian,
        subKegiatanNama: itemLamaObj.subKegiatanNama,
        statusPerubahan: 'hilang',
        paguLama: getPaguByPhase(itemLamaObj, phase),
        paguBaru: 0,
        realisasiLama: itemLamaObj.realisasiSpj,
        realisasiBaru: 0,
      });
    }
  }

  return {
    itemBaru,
    itemBerubah,
    itemTidakBerubah,
    itemHilang,
    selisihPagu: totalPaguBaru - totalPaguLama,
    selisihRealisasi: totalRealBaru - totalRealLama,
    detailPerubahan,
  };
}

export function countSubkegiatanByStatus(
  subkegiatans: SubkegiatanSummary[],
  settings: AppSettings,
): { belum: number; rendah: number; baik: number; total: number } {
  let belum = 0;
  let rendah = 0;
  let baik = 0;
  for (const sub of subkegiatans) {
    const status = getRealizationStatus(
      sub.realisasi,
      sub.paguAktif,
      settings.ambangRealisasiBaik,
    );
    if (status === 'belum') belum += 1;
    else if (status === 'rendah') rendah += 1;
    else baik += 1;
  }
  return { belum, rendah, baik, total: subkegiatans.length };
}

export function evaluateKegiatanWarnings(
  items: RekeningItem[],
  phase: BudgetPhase,
  settings: AppSettings,
): KegiatanWarningSummary {
  const targetPersen = Math.max(1, settings.ambangRealisasiBaik || 75);
  const kegiatans = summarizeKegiatan(items, phase, targetPersen);
  const subkegiatans = summarizeSubkegiatan(items, phase, targetPersen);

  const subBermasalahByKegiatan = new Map<string, number>();
  for (const sub of subkegiatans) {
    if (sub.paguAktif <= 0) continue;
    if (sub.persentase < targetPersen) {
      subBermasalahByKegiatan.set(
        sub.kegiatanKode,
        (subBermasalahByKegiatan.get(sub.kegiatanKode) || 0) + 1,
      );
    }
  }

  let totalKegiatanAktif = 0;
  let totalSesuaiTarget = 0;
  let belumCount = 0;
  let rendahCount = 0;
  let totalKekuranganTargetNominal = 0;
  const warnings: KegiatanWarningItem[] = [];

  for (const keg of kegiatans) {
    if (keg.paguAktif <= 0) continue;
    totalKegiatanAktif += 1;

    if (keg.persentase >= targetPersen) {
      totalSesuaiTarget += 1;
      continue;
    }

    const targetNominal = (keg.paguAktif * targetPersen) / 100;
    const kekuranganTargetNominal = Math.max(0, targetNominal - keg.realisasi);
    const selisihPersenTarget = Math.max(0, targetPersen - keg.persentase);

    if (keg.realisasi <= 0) {
      belumCount += 1;
    } else {
      rendahCount += 1;
    }

    totalKekuranganTargetNominal += kekuranganTargetNominal;

    const tingkatPeringatan: KegiatanWarningItem['tingkatPeringatan'] =
      keg.realisasi <= 0 || keg.persentase < targetPersen * 0.5
        ? 'kritis'
        : 'peringatan';

    warnings.push({
      ...keg,
      status: keg.realisasi <= 0 ? 'belum' : 'rendah',
      targetPersen,
      targetNominal,
      kekuranganTargetNominal,
      selisihPersenTarget,
      subkegiatanBermasalah: subBermasalahByKegiatan.get(keg.kode) || 0,
      tingkatPeringatan,
    });
  }

  warnings.sort((a, b) => {
    if (a.status !== b.status) {
      return a.status === 'belum' ? -1 : 1;
    }
    if (Math.abs(a.persentase - b.persentase) > 0.01) {
      return a.persentase - b.persentase;
    }
    return b.kekuranganTargetNominal - a.kekuranganTargetNominal;
  });

  return {
    targetPersen,
    totalKegiatanAktif,
    totalSesuaiTarget,
    belumCount,
    rendahCount,
    totalPeringatan: warnings.length,
    totalKekuranganTargetNominal,
    warnings,
  };
}

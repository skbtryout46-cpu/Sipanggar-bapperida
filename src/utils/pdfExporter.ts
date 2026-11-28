import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { AppSettings, BudgetPhase, BudgetSnapshot } from '../types/budget';
import {
  getStatusLabel,
  summarizeGlobals,
  summarizePrograms,
  summarizeSubkegiatan,
} from './budgetAnalytics';
import {
  formatPersen,
  formatRupiah,
  formatTanggal,
  getPhaseLabel,
} from './formatters';

export function exportLaporanPdf(
  snapshot: BudgetSnapshot,
  phase: BudgetPhase,
  settings: AppSettings,
): void {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const totals = summarizeGlobals(snapshot.items, phase);
  const programs = summarizePrograms(snapshot.items, phase);
  const subkegiatans = summarizeSubkegiatan(
    snapshot.items,
    phase,
    settings.ambangRealisasiBaik,
  );

  // Header / Kop Instansi
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('PEMERINTAH KABUPATEN NAGEKEO', 148.5, 13, { align: 'center' });
  doc.setFontSize(12);
  doc.text(settings.namaInstansi.toUpperCase(), 148.5, 19, { align: 'center' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text(
    `Laporan Pemantauan Anggaran dan Realisasi Keuangan (SIPANGGAR) — TA ${snapshot.tahunAnggaran} | Fase: ${getPhaseLabel(phase)}`,
    148.5,
    24.5,
    { align: 'center' },
  );

  doc.setDrawColor(15, 36, 71);
  doc.setLineWidth(0.6);
  doc.line(14, 27.5, 283, 27.5);

  // Ringkasan Eksekutif
  autoTable(doc, {
    startY: 31,
    head: [['Total Pagu Aktif', 'Total Realisasi SPJ', 'Sisa Anggaran', 'Persentase Serapan', 'Jumlah Subkegiatan']],
    body: [
      [
        formatRupiah(totals.paguAktif),
        formatRupiah(totals.realisasi),
        formatRupiah(totals.sisa),
        formatPersen(totals.persentase),
        `${totals.jumlahSubkegiatan} Subkegiatan (${totals.jumlahRekening} Rekening)`,
      ],
    ],
    theme: 'grid',
    headStyles: { fillColor: [15, 36, 71], textColor: 255, fontSize: 8.5 },
    bodyStyles: { fontSize: 9, fontStyle: 'bold' },
    margin: { left: 14, right: 14 },
  });

  const afterKpiY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 6;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text('A. Rekapitulasi Anggaran dan Realisasi per Program', 14, afterKpiY);

  autoTable(doc, {
    startY: afterKpiY + 2.5,
    head: [
      [
        'Kode',
        'Nama Program',
        'Pagu Induk',
        'Pergeseran II',
        'Perubahan',
        'Pagu Aktif',
        'Realisasi SPJ',
        'Sisa Pagu',
        'Serapan',
      ],
    ],
    body: [
      ...programs.map((p) => [
        p.kode,
        p.nama,
        formatRupiah(p.anggaranInduk),
        formatRupiah(p.anggaranPergeseran2),
        formatRupiah(p.anggaranPerubahan),
        formatRupiah(p.paguAktif),
        formatRupiah(p.realisasi),
        formatRupiah(p.sisa),
        formatPersen(p.persentase),
      ]),
      [
        'TOTAL',
        'JUMLAH KESELURUHAN',
        formatRupiah(totals.anggaranInduk),
        formatRupiah(totals.anggaranPergeseran2),
        formatRupiah(totals.anggaranPerubahan),
        formatRupiah(totals.paguAktif),
        formatRupiah(totals.realisasi),
        formatRupiah(totals.sisa),
        formatPersen(totals.persentase),
      ],
    ],
    theme: 'striped',
    headStyles: { fillColor: [30, 58, 138], textColor: 255, fontSize: 8 },
    bodyStyles: { fontSize: 7.8 },
    columnStyles: {
      0: { cellWidth: 16 },
      1: { cellWidth: 74 },
      2: { halign: 'right' },
      3: { halign: 'right' },
      4: { halign: 'right' },
      5: { halign: 'right' },
      6: { halign: 'right' },
      7: { halign: 'right' },
      8: { halign: 'right', cellWidth: 16 },
    },
    margin: { left: 14, right: 14 },
  });

  // Halaman kedua: Monitoring Subkegiatan
  doc.addPage();
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text('B. Monitoring Realisasi per Subkegiatan', 14, 15);

  autoTable(doc, {
    startY: 18,
    head: [
      [
        'No',
        'Kode',
        'Subkegiatan',
        'Program',
        'Pagu Aktif',
        'Realisasi SPJ',
        'Sisa Anggaran',
        'Serapan',
        'Status',
      ],
    ],
    body: subkegiatans.map((sub, idx) => [
      String(idx + 1),
      sub.kode,
      sub.nama,
      sub.programNama,
      formatRupiah(sub.paguAktif),
      formatRupiah(sub.realisasi),
      formatRupiah(sub.sisa),
      formatPersen(sub.persentase),
      getStatusLabel(sub.status),
    ]),
    theme: 'grid',
    headStyles: { fillColor: [15, 36, 71], textColor: 255, fontSize: 7.5 },
    bodyStyles: { fontSize: 7.2 },
    columnStyles: {
      0: { cellWidth: 8, halign: 'center' },
      1: { cellWidth: 26 },
      2: { cellWidth: 62 },
      3: { cellWidth: 52 },
      4: { halign: 'right' },
      5: { halign: 'right' },
      6: { halign: 'right' },
      7: { halign: 'right', cellWidth: 15 },
      8: { cellWidth: 26 },
    },
    margin: { left: 14, right: 14 },
  });

  // Blok Tanda Tangan
  const finalY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY;
  const sigY = finalY > 155 ? 25 : finalY + 10;
  if (finalY > 155) {
    doc.addPage();
  }
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text(`Mbay, ${formatTanggal(snapshot.tanggalDiperbarui)}`, 215, sigY);
  doc.text('Kepala BAPPERIDA / Pengguna Anggaran,', 215, sigY + 5);
  doc.setFont('helvetica', 'bold');
  doc.text(settings.kepalaBadanNama, 215, sigY + 23);
  doc.setFont('helvetica', 'normal');
  doc.text(`NIP. ${settings.kepalaBadanNip}`, 215, sigY + 28);

  doc.save(`Laporan_SIPANGGAR_BAPPERIDA_Nagekeo_${snapshot.tahunAnggaran}.pdf`);
}

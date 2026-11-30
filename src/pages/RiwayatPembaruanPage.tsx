import { useState } from 'react';
import {
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  FileSpreadsheet,
  Trash2,
} from 'lucide-react';
import { BudgetSnapshot, ImportHistoryEntry, UserAccount } from '../types/budget';
import {
  formatRupiah,
  formatTanggalWaktu,
  formatUkuranFile,
} from '../utils/formatters';

interface RiwayatPembaruanPageProps {
  history: ImportHistoryEntry[];
  snapshots: BudgetSnapshot[];
  activeSnapshotId: string;
  baselineSnapshotId: string;
  user: UserAccount;
  onSelectSnapshot: (snapshotId: string) => void;
  onDeleteSnapshot: (snapshotId: string) => void;
}

export function RiwayatPembaruanPage({
  history,
  snapshots,
  activeSnapshotId,
  baselineSnapshotId,
  user,
  onSelectSnapshot,
  onDeleteSnapshot,
}: RiwayatPembaruanPageProps) {
  const [expandedId, setExpandedId] = useState<string | null>(
    history[0]?.id ?? null,
  );
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deleteNotice, setDeleteNotice] = useState<string>('');

  const isAdmin = user.role === 'admin';

  return (
    <div className="space-y-5 sm:space-y-6">
      <section className="bg-white rounded-xl border border-slate-200 p-4 sm:p-5">
        <h2 className="text-base font-bold text-slate-900">
          Riwayat Impor &amp; Pembaruan Kertas Kerja
        </h2>
        <p className="text-xs text-slate-500 mt-1">
          Setiap pembaruan data Excel tercatat bersama selisih pagu, realisasi, serta rincian rekening yang berubah. Anda dapat mengaktifkan kembali versi data periode sebelumnya atau menghapus kertas kerja jika terjadi kesalahan input.
        </p>
      </section>

      {deleteNotice && (
        <div className="flex items-start gap-3 p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs sm:text-sm">
          <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
          <div className="font-medium">{deleteNotice}</div>
        </div>
      )}

      <div className="space-y-4">
        {history.map((entry) => {
          const isActive = entry.snapshotId === activeSnapshotId;
          const snapshotExists = snapshots.some((s) => s.id === entry.snapshotId);
          const isExpanded = expandedId === entry.id;
          const canDelete =
            isAdmin &&
            snapshotExists &&
            (entry.snapshotId !== baselineSnapshotId || snapshots.length > 1);
          const isConfirmingDelete = confirmDeleteId === entry.id;

          return (
            <section
              key={entry.id}
              className={`bg-white rounded-xl border p-4 sm:p-5 transition-colors ${
                isActive ? 'border-blue-400' : 'border-slate-200'
              }`}
            >
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="flex items-start gap-3 min-w-0">
                  <div className="p-2.5 rounded-lg bg-slate-100 text-blue-900 shrink-0">
                    <FileSpreadsheet className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-sm font-bold text-slate-900 truncate">
                        {entry.namaFile}
                      </h3>
                      {isActive && (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-blue-800">
                          <Check className="w-3.5 h-3.5" />
                          <span>Aktif di Dashboard</span>
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-slate-500 mt-1">
                      TA {entry.tahunAnggaran} · {formatTanggalWaktu(entry.tanggalImpor)} · {formatUkuranFile(entry.ukuranFileBytes)}
                    </div>
                    <div className="text-xs text-slate-600 mt-1">
                      Diunggah oleh: <span className="font-semibold text-slate-800">{entry.olehNama}</span> ({entry.olehJabatan})
                    </div>
                    {entry.catatan && (
                      <p className="text-xs text-slate-600 mt-1.5">{entry.catatan}</p>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                  <div className="text-left lg:text-right mr-1">
                    <div className="text-[11px] text-slate-500">Total Pagu / Realisasi</div>
                    <div className="text-xs font-mono tabular-nums font-bold text-slate-900">
                      {formatRupiah(entry.totalPagu)}
                    </div>
                    <div className="text-xs font-mono tabular-nums font-semibold text-emerald-700">
                      SPJ: {formatRupiah(entry.totalRealisasi)}
                    </div>
                  </div>

                  {snapshotExists && !isActive && (
                    <button
                      type="button"
                      onClick={() => onSelectSnapshot(entry.snapshotId)}
                      className="px-3 py-1.5 rounded-lg text-xs font-semibold border border-blue-200 bg-blue-50 text-blue-900 hover:bg-blue-100 whitespace-nowrap"
                    >
                      Aktifkan Versi Ini
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => setExpandedId(isExpanded ? null : entry.id)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold border border-slate-200 text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                  >
                    <span>Ringkasan Selisih</span>
                    {isExpanded ? (
                      <ChevronUp className="w-3.5 h-3.5" />
                    ) : (
                      <ChevronDown className="w-3.5 h-3.5" />
                    )}
                  </button>

                  {canDelete && (
                    !isConfirmingDelete ? (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(entry.id)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold border border-red-200 bg-red-50 text-red-700 hover:bg-red-100 whitespace-nowrap"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Hapus Kertas Kerja</span>
                      </button>
                    ) : (
                      <div className="flex flex-wrap items-center gap-1.5 bg-red-50 border border-red-200 px-2.5 py-1 rounded-lg">
                        <span className="text-[11px] font-medium text-red-800">
                          Hapus?
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            onDeleteSnapshot(entry.snapshotId);
                            setConfirmDeleteId(null);
                            setDeleteNotice(
                              `Kertas kerja "${entry.namaFile}" berhasil dihapus${isActive ? ' dan dashboard dialihkan ke versi data sebelumnya' : ''}.`,
                            );
                          }}
                          className="px-2 py-0.5 rounded text-[11px] font-bold bg-red-700 text-white hover:bg-red-800 whitespace-nowrap"
                        >
                          Ya, Hapus
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="px-2 py-0.5 rounded text-[11px] font-semibold bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                        >
                          Batal
                        </button>
                      </div>
                    )
                  )}
                </div>
              </div>

              {isExpanded && (
                <div className="mt-4 pt-4 border-t border-slate-200 space-y-3">
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5 sm:gap-3 text-xs">
                    <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                      <div className="text-slate-500">Baris Valid</div>
                      <div className="font-mono font-bold text-slate-900 mt-0.5">
                        {entry.jumlahBarisValid} item
                      </div>
                    </div>
                    <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                      <div className="text-slate-500">Item Baru</div>
                      <div className="font-mono font-bold text-blue-800 mt-0.5">
                        +{entry.diff.itemBaru}
                      </div>
                    </div>
                    <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                      <div className="text-slate-500">Item Berubah</div>
                      <div className="font-mono font-bold text-amber-700 mt-0.5">
                        {entry.diff.itemBerubah}
                      </div>
                    </div>
                    <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                      <div className="text-slate-500">Selisih Pagu</div>
                      <div className="font-mono font-bold text-slate-900 mt-0.5">
                        {entry.diff.selisihPagu >= 0 ? '+' : ''}
                        {formatRupiah(entry.diff.selisihPagu)}
                      </div>
                    </div>
                    <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                      <div className="text-slate-500">Selisih Realisasi</div>
                      <div className="font-mono font-bold text-emerald-700 mt-0.5">
                        {entry.diff.selisihRealisasi >= 0 ? '+' : ''}
                        {formatRupiah(entry.diff.selisihRealisasi)}
                      </div>
                    </div>
                  </div>

                  {entry.diff.detailPerubahan.length > 0 && (
                    <div className="overflow-x-auto border border-slate-200 rounded-lg max-h-60">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                          <tr>
                            <th className="py-2 px-3">Status</th>
                            <th className="py-2 px-3">Subkegiatan</th>
                            <th className="py-2 px-3">Uraian</th>
                            <th className="py-2 px-3 text-right">Realisasi Lama</th>
                            <th className="py-2 px-3 text-right">Realisasi Baru</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {entry.diff.detailPerubahan.slice(0, 20).map((d) => (
                            <tr key={d.key}>
                              <td className="py-1.5 px-3 font-semibold capitalize">
                                {d.statusPerubahan}
                              </td>
                              <td className="py-1.5 px-3 max-w-[200px] truncate">
                                {d.subKegiatanNama}
                              </td>
                              <td className="py-1.5 px-3">{d.uraian}</td>
                              <td className="py-1.5 px-3 text-right font-mono tabular-nums">
                                {formatRupiah(d.realisasiLama)}
                              </td>
                              <td className="py-1.5 px-3 text-right font-mono tabular-nums font-semibold">
                                {formatRupiah(d.realisasiBaru)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
}

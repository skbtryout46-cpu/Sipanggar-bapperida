import * as XLSX from 'xlsx';
import {
  AppSettings,
  BudgetPhase,
  BudgetSnapshot,
  ParsedExcelRowResult,
  RekeningItem,
} from '../types/budget';
import { OFFICIAL_PROGRAM_NAMES } from '../config/appConfig';
import {
  getPaguByPhase,
  getStatusLabel,
  summarizeGlobals,
  summarizePrograms,
  summarizeSubkegiatan,
} from './budgetAnalytics';
import { getPhaseLabel } from './formatters';

const MAX_SPREADSHEET_BYTES = 10 * 1024 * 1024; // 10 MB
const ALLOWED_SPREADSHEET_EXT = /\.(xlsx|xls|csv)$/i;

function sanitizeSpreadsheetText(value: unknown): string {
  const s = String(value ?? '');
  if (!s) return '';
  const trimmedStart = s.replace(/^[\s\u00A0]+/, '');
  if (/^[=+\-@\t\r]/.test(trimmedStart)) {
    return `'${s}`;
  }
  return s;
}

function parseIndoNumber(raw: unknown): number {
  if (typeof raw === 'number') {
    return Number.isFinite(raw) ? Math.round(raw) : 0;
  }
  if (typeof raw !== 'string') return 0;
  const cleaned = raw.trim();
  if (!cleaned || cleaned === '-' || cleaned === 'Rp-') return 0;
  // Format Indonesia: 3.426.932.118 atau 3.426.932.118,00
  const noCurrency = cleaned.replace(/rp/gi, '').replace(/\s+/g, '');
  if (!noCurrency || noCurrency === '-') return 0;

  // Format US/Excel string bila koma sebagai ribuan dan titik desimal (misal 1,234,567.00)
  if (/^-?\d{1,3}(,\d{3})+(\.\d+)?$/.test(noCurrency)) {
    const parsedUs = Number(noCurrency.replace(/,/g, ''));
    return Number.isFinite(parsedUs) ? Math.round(parsedUs) : 0;
  }

  // Format Indonesia: titik sebagai pemisah ribuan, koma desimal di akhir
  const withoutDecimalComma = noCurrency.replace(/,\d{1,2}$/, '');
  const digitsOnly = withoutDecimalComma.replace(/\./g, '').replace(/,/g, '');
  const parsed = Number(digitsOnly);
  return Number.isFinite(parsed) ? Math.round(parsed) : 0;
}

function normalizeSumberDana(raw: unknown): string {
  const s = String(raw ?? '').trim();
  if (!s || s === '-') return 'Tanpa Keterangan';
  if (/p.*h.*m.*t.*n/i.test(s)) return 'Penghematan Belanja';
  return s;
}

function inferKategori(rekKode: string): {
  kategoriKode: string;
  kategoriNama: string;
  subKategoriKode: string;
  subKategoriNama: string;
} {
  const parts = rekKode.trim().split(/\s+/);
  const subKategoriKode = parts.slice(0, 4).join(' ');
  const kategoriKode = parts.slice(0, 3).join(' ');

  if (kategoriKode === '5 1 01') {
    return {
      kategoriKode,
      kategoriNama: 'Belanja Pegawai',
      subKategoriKode,
      subKategoriNama: 'Belanja Pegawai ASN',
    };
  }
  if (
    subKategoriKode === '5 1 02 10' ||
    kategoriKode === '5 2 02' ||
    (parts[0] === '5' && parts[1] === '2')
  ) {
    return {
      kategoriKode: kategoriKode.startsWith('5 2') ? kategoriKode : '5 2 02',
      kategoriNama: 'Belanja Modal Peralatan dan Mesin',
      subKategoriKode,
      subKategoriNama: 'Belanja Modal Peralatan dan Mesin',
    };
  }
  return {
    kategoriKode: '5 1 02',
    kategoriNama: 'Belanja Barang dan Jasa',
    subKategoriKode,
    subKategoriNama: 'Belanja Barang dan Jasa',
  };
}

function normalizeHeader(h: unknown): string {
  return String(h ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

function findOfficialProgramCodeByName(rawName: string): string {
  const norm = rawName
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, ' ')
    .trim();
  if (!norm) return '';
  for (const [kode, officialName] of Object.entries(OFFICIAL_PROGRAM_NAMES)) {
    const normOfficial = officialName.toUpperCase().replace(/[^A-Z0-9]+/g, ' ').trim();
    if (norm === normOfficial || (norm.length >= 18 && normOfficial.includes(norm))) {
      return kode;
    }
  }
  return '';
}

function normalizeHierarchyParts(parts: string[]): string[] {
  if (parts.length === 3) {
    return [parts[0], parts[1].padStart(2, '0'), parts[2].padStart(2, '0')];
  }
  if (parts.length === 5) {
    return [
      parts[0],
      parts[1].padStart(2, '0'),
      parts[2].padStart(2, '0'),
      parts[3],
      parts[4].padStart(2, '0'),
    ];
  }
  if (parts.length === 6) {
    return [
      parts[0],
      parts[1].padStart(2, '0'),
      parts[2].padStart(2, '0'),
      parts[3],
      parts[4].padStart(2, '0'),
      parts[5].padStart(2, '0'),
    ];
  }
  return parts;
}

function expandSquishedHierarchyTokens(tokens: string[]): string[] {
  if (tokens.length === 5 && tokens[0] === '5') {
    // Mis. "5 01 02 201 06" -> ['5','01','02','2','01','06']
    if (/^[12]\d{2}$/.test(tokens[3]) && /^\d{1,2}$/.test(tokens[4])) {
      return [
        tokens[0],
        tokens[1],
        tokens[2],
        tokens[3][0],
        tokens[3].slice(1),
        tokens[4],
      ];
    }
    // Mis. "5 01 02 2 0106" -> ['5','01','02','2','01','06']
    if (/^[12]$/.test(tokens[3]) && /^\d{4}$/.test(tokens[4])) {
      return [
        tokens[0],
        tokens[1],
        tokens[2],
        tokens[3],
        tokens[4].slice(0, 2),
        tokens[4].slice(2),
      ];
    }
    // Mis. "5 0102 2 01 06" -> ['5','01','02','2','01','06']
    if (/^\d{4}$/.test(tokens[1]) && /^[12]$/.test(tokens[2])) {
      return [
        tokens[0],
        tokens[1].slice(0, 2),
        tokens[1].slice(2),
        tokens[2],
        tokens[3],
        tokens[4],
      ];
    }
  }
  if (tokens.length === 4) {
    // Mis. "50102 2 01 06" -> ['5','01','02','2','01','06']
    if (/^5\d{4}$/.test(tokens[0]) && /^[12]$/.test(tokens[1])) {
      return [
        '5',
        tokens[0].slice(1, 3),
        tokens[0].slice(3, 5),
        tokens[1],
        tokens[2],
        tokens[3],
      ];
    }
    // Mis. "5 0102 2 01" -> ['5','01','02','2','01']
    if (tokens[0] === '5' && /^\d{4}$/.test(tokens[1]) && /^[12]$/.test(tokens[2])) {
      return [
        '5',
        tokens[1].slice(0, 2),
        tokens[1].slice(2),
        tokens[2],
        tokens[3],
      ];
    }
  }
  return tokens;
}

/**
 * Mengurai kode rekening/program/kegiatan/subkegiatan menjadi segmen standar
 * Mendukung format berspasi ("5 01 01"), bertitik ("5.01.01"), maupun rapat ("50101" / "510201010024").
 */
function parseApbdCodeParts(raw: unknown): string[] {
  const str = String(raw ?? '').trim();
  if (!str) return [];

  const withoutPrefix = str
    .replace(/^(program|sub[\s.\-_]*kegiatan|kegiatan|kode)\s*[:\-]?\s*/i, '')
    .trim();
  const normalized = withoutPrefix
    .replace(/[.\-_/]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  // Semua kode Program, Kegiatan, Subkegiatan, dan Rekening Belanja BAPPERIDA diawali digit 5
  if (!/^5(\s|\d|$)/.test(normalized)) return [];

  const tokens = normalized.split(' ').filter(Boolean);
  const leadingNumeric: string[] = [];
  for (const t of tokens) {
    if (/^\d{1,5}$/.test(t)) {
      leadingNumeric.push(t);
      if (leadingNumeric.length === 6) break;
    } else {
      break;
    }
  }
  const expanded = expandSquishedHierarchyTokens(leadingNumeric);
  if (expanded.length >= 2 && expanded[0] === '5') {
    // Pulihkan nol di depan bila sel diawali kata "Program" (mis. "Program 5.1.1" -> 5 01 01)
    if (
      /^program\b/i.test(str) &&
      expanded.length === 3 &&
      (expanded[1].length === 1 || expanded[2].length === 1)
    ) {
      return [
        expanded[0],
        expanded[1].padStart(2, '0'),
        expanded[2].padStart(2, '0'),
      ];
    }
    return expanded;
  }

  // Fallback untuk kode rapat tanpa spasi (mis. dari PDF ke Excel)
  const firstToken = tokens[0] || '';
  const compact = /^\d+$/.test(firstToken) ? firstToken : normalized.replace(/\s+/g, '');
  if (!/^\d+$/.test(compact) || compact[0] !== '5') return [];

  // Kode Belanja (harus diawali 5 dan segmen ke-2 adalah 1..4)
  if (/^[1-4]$/.test(compact[1])) {
    if (compact.length === 2) return ['5', compact[1]];
    if (compact.length === 4) return ['5', compact[1], compact.slice(2, 4)];
    if (compact.length === 6) return ['5', compact[1], compact.slice(2, 4), compact.slice(4, 6)];
    if (compact.length === 8) {
      return ['5', compact[1], compact.slice(2, 4), compact.slice(4, 6), compact.slice(6, 8)];
    }
    if (compact.length === 12) {
      return [
        '5',
        compact[1],
        compact.slice(2, 4),
        compact.slice(4, 6),
        compact.slice(6, 8),
        compact.slice(8, 12),
      ];
    }
  }

  // Kode Program / Kegiatan / Subkegiatan Urusan 5: segmen ke-2 adalah 2 digit (01, 05, dll.)
  if (compact.length === 5) {
    return [compact[0], compact.slice(1, 3), compact.slice(3, 5)];
  }
  if (compact.length === 8) {
    return [
      compact[0],
      compact.slice(1, 3),
      compact.slice(3, 5),
      compact.slice(5, 6),
      compact.slice(6, 8),
    ];
  }
  if (compact.length === 10) {
    return [
      compact[0],
      compact.slice(1, 3),
      compact.slice(3, 5),
      compact.slice(5, 6),
      compact.slice(6, 8),
      compact.slice(8, 10),
    ];
  }

  return [];
}

function classifyApbdCode(
  parts: string[],
  uraianHint = '',
):
  | 'program'
  | 'kegiatan'
  | 'subkegiatan'
  | 'leaf_rekening'
  | 'subtotal_belanja'
  | 'unknown' {
  if (parts.length === 0 || parts[0] !== '5') return 'unknown';

  const looksLikeBelanjaUraian =
    /^(belanja|honorarium|uang|tunjangan|gaji|iuran|jasa\s+tenaga|alat\s+tulis|atk\b|kertas|bahan|makanan|perjalanan)/i.test(
      uraianHint.trim(),
    );

  // Deteksi subkegiatan yang kehilangan angka 0 di depan pada segmen ke-2 (mis. 5 1 02 2 01 06)
  if (
    parts.length === 6 &&
    /^[12]$/.test(parts[3] || '') &&
    (parts[4] || '').length <= 2 &&
    (parts[5] || '').length <= 2 &&
    !looksLikeBelanjaUraian
  ) {
    return 'subkegiatan';
  }

  const isBelanjaBranch =
    parts[0] === '5' && /^[1-4]$/.test(parts[1] || '');

  if (parts.length === 6 && isBelanjaBranch) {
    return 'leaf_rekening';
  }
  if (isBelanjaBranch && parts.length >= 2 && parts.length <= 5) {
    return 'subtotal_belanja';
  }
  // Program standar (3 segmen dengan bidang 2 digit) atau ter-padding .0.00 / .00
  if (
    !isBelanjaBranch &&
    /^\d{2}$/.test(parts[1] || '') &&
    /^\d{2}$/.test(parts[2] || '') &&
    (parts.length === 3 ||
      (parts.length === 4 && /^0+$/.test(parts[3])) ||
      (parts.length === 5 && /^0+$/.test(parts[3]) && /^0+$/.test(parts[4])))
  ) {
    return 'program';
  }
  if (
    parts.length === 5 &&
    !isBelanjaBranch &&
    ((/^\d{2}$/.test(parts[1] || '') && /^\d{2}$/.test(parts[2] || '')) ||
      (/^[12]$/.test(parts[3] || '') && (parts[4] || '').length <= 2))
  ) {
    return 'kegiatan';
  }
  if (
    parts.length === 6 &&
    !isBelanjaBranch &&
    ((/^\d{2}$/.test(parts[1] || '') && /^\d{2}$/.test(parts[2] || '')) ||
      (/^[12]$/.test(parts[3] || '') && (parts[5] || '').length <= 2))
  ) {
    return 'subkegiatan';
  }

  return 'unknown';
}

function isSummaryOrTotalRow(text: string): boolean {
  const cleaned = text.trim();
  if (!cleaned) return false;
  return /^(jumlah(\s+(seluruh|total|anggaran|spj|realisasi))?|total(\s+keseluruhan)?|grand\s*total|subtotal|sub\s*total|rekapitulasi)/i.test(
    cleaned,
  );
}

function findHeaderCol(headers: string[], ...candidates: string[]): number {
  for (const candidate of candidates) {
    const exactIdx = headers.findIndex((h) => h === candidate);
    if (exactIdx !== -1) return exactIdx;
  }
  for (const candidate of candidates) {
    const partialIdx = headers.findIndex((h) => h.includes(candidate));
    if (partialIdx !== -1) return partialIdx;
  }
  return -1;
}

interface ColumnMapping {
  kode: number;
  uraian: number;
  sumber: number;
  induk: number;
  perg2: number;
  perub: number;
  spj: number;
}

function detectHeaderMapping(rows: unknown[][]): {
  headerEndRowIdx: number;
  isTabularSipanggar: boolean;
  mapping: ColumnMapping;
} | null {
  for (let i = 0; i < Math.min(rows.length, 60); i++) {
    const row1 = rows[i] || [];
    const row2 = rows[i + 1] || [];
    const maxCols = Math.max(row1.length, row2.length);

    const singleNorm = Array.from({ length: row1.length }, (_, idx) =>
      normalizeHeader(row1[idx]),
    );
    const mergedNorm = Array.from({ length: maxCols }, (_, idx) =>
      normalizeHeader(`${row1[idx] ?? ''} ${row2[idx] ?? ''}`),
    );

    const hasUraian = singleNorm.some((c) => c.includes('uraian'));
    const hasCodeCol = singleNorm.some(
      (c) =>
        c.includes('koderekening') ||
        c.includes('rekeningkode') ||
        c.includes('subkegiatankode') ||
        c.includes('kodesubkegiatan'),
    );
    if (!hasUraian && !hasCodeCol) continue;

    // Deteksi apakah ada sub-header di baris berikutnya (mis. Induk / Pergeseran 2 / Perubahan)
    const row2LooksLikeSubheader = row2.some((cell) => {
      const n = normalizeHeader(cell);
      return (
        n === 'induk' ||
        n.includes('pergeseran') ||
        n === 'perubahan' ||
        n.includes('lsup') ||
        n.includes('gutu')
      );
    });

    const headers = row2LooksLikeSubheader ? mergedNorm : singleNorm;
    const findCol = (...candidates: string[]) => findHeaderCol(headers, ...candidates);

    const hasSubCol =
      findCol('subkegiatankode', 'kodesubkegiatan') !== -1 ||
      (findCol('programkode', 'kodeprogram') !== -1 &&
        findCol('kegiatankode', 'kodekegiatan') !== -1);

    const colKode = findCol('rekeningkode', 'koderekening', 'kode');
    const colUraian = findCol('uraianbelanja', 'uraian');
    const colSumber = findCol('sumberdana', 'sumber');
    const colInduk = findCol('anggaraninduk', 'paguinduk', 'induk');
    const colPerg2 = findCol('anggaranpergeseran2', 'pergeseran2', 'pergeseran');
    const colPerub = findCol('anggaranperubahan', 'paguperubahan', 'perubahan');
    const colSpj = findCol('realisasispj', 'jumlahspj', 'realisasi', 'spj');

    const hasAtLeastOneBudgetCol =
      colInduk !== -1 || colPerg2 !== -1 || colPerub !== -1 || colSpj !== -1;

    if ((colKode !== -1 || colUraian !== -1) && (hasSubCol || hasAtLeastOneBudgetCol)) {
      return {
        headerEndRowIdx: row2LooksLikeSubheader ? i + 1 : i,
        isTabularSipanggar:
          hasSubCol && findCol('rekeningkode', 'koderekening') !== -1 && colUraian !== -1,
        mapping: {
          kode: colKode,
          uraian: colUraian,
          sumber: colSumber,
          induk: colInduk,
          perg2: colPerg2,
          perub: colPerub,
          spj: colSpj,
        },
      };
    }
  }
  return null;
}

function selectTargetSheets(sheetNames: string[]): string[] {
  if (sheetNames.length <= 1) return sheetNames;

  // Jika workbook merupakan ekspor SIPANGGAR (memiliki Rincian Rekening + Ringkasan/Monitoring),
  // gunakan sheet rincian saja agar tidak terjadi pembacaan ganda dari sheet ringkasan.
  const explicitRincian = sheetNames.filter((name) =>
    /rincian.*rekening|^rincian$|^rekening$/i.test(name.trim()),
  );
  if (explicitRincian.length > 0) {
    return explicitRincian;
  }

  // Abaikan sheet rekap/ringkasan/kas jika ada sheet data/program lain
  const nonSummary = sheetNames.filter(
    (name) =>
      !/^(ringkasan|rekap|rekapitulasi|monitoring|rekonsiliasi|kas|cover|grafik|petunjuk|panduan)/i.test(
        name.trim(),
      ),
  );
  return nonSummary.length > 0 ? nonSummary : [sheetNames[0]];
}

function parseWorkbookObject(workbook: XLSX.WorkBook): ParsedExcelRowResult {
  if (!workbook.SheetNames.length) {
    return {
      items: [],
      warnings: [],
      errors: ['Berkas spreadsheet tidak memiliki lembar kerja (sheet).'],
      detectedFormat: 'tabular_sipanggar',
      sheetName: '',
      totalRawRows: 0,
    };
  }

  const targetSheets = selectTargetSheets(workbook.SheetNames);
  const allItems: RekeningItem[] = [];
  const allWarnings: string[] = [];
  const allErrors: string[] = [];
  const parsedSheetNames: string[] = [];
  let totalRawRows = 0;
  let lastFormat: ParsedExcelRowResult['detectedFormat'] = 'tabular_sipanggar';
  let sharedContext: LpjParseContext = {
    currentProgKode: '',
    currentProgNama: '',
    currentKegKode: '',
    currentKegNama: '',
    currentSubKode: '',
    currentSubNama: '',
  };

  for (const name of targetSheets) {
    const sheet = workbook.Sheets[name];
    if (!sheet) continue;
    const rows = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, defval: '' });
    if (rows.length < 2) continue;

    totalRawRows += rows.length;
    const headerDetection = detectHeaderMapping(rows);
    const res = headerDetection?.isTabularSipanggar
      ? parseTabularFormat(rows, headerDetection.headerEndRowIdx, name)
      : parseHierarchicalLpjFormat(
          rows,
          name,
          headerDetection ? headerDetection : null,
          sharedContext,
        );

    if (res.contextOut) {
      sharedContext = res.contextOut;
    }

    if (res.items.length > 0) {
      parsedSheetNames.push(name);
      lastFormat = res.detectedFormat;
      // Pastikan ID tetap unik lintas sheet
      const sheetPrefix =
        targetSheets.length > 1 ? `s${parsedSheetNames.length}-` : '';
      for (const item of res.items) {
        allItems.push(sheetPrefix ? { ...item, id: `${sheetPrefix}${item.id}` } : item);
      }
      for (const w of res.warnings) {
        allWarnings.push(targetSheets.length > 1 ? `[${name}] ${w}` : w);
      }
    } else if (res.errors.length > 0 && targetSheets.length === 1) {
      allErrors.push(...res.errors);
    }
  }

  if (allItems.length === 0) {
    return {
      items: [],
      warnings: allWarnings,
      errors:
        allErrors.length > 0
          ? allErrors
          : [
              `Sheet "${targetSheets.join(', ')}" tidak memiliki baris rincian rekening yang valid.`,
            ],
      detectedFormat: lastFormat,
      sheetName: targetSheets.join(', '),
      totalRawRows,
    };
  }

  return {
    items: allItems,
    warnings: allWarnings,
    errors: [],
    detectedFormat: lastFormat,
    sheetName: parsedSheetNames.join(', '),
    totalRawRows,
  };
}

export async function parseExcelWorkbook(file: File): Promise<ParsedExcelRowResult> {
  if (!ALLOWED_SPREADSHEET_EXT.test(file.name)) {
    return {
      items: [],
      warnings: [],
      errors: [
        'Ekstensi berkas tidak didukung. Unggah berkas dengan format .xlsx, .xls, atau .csv.',
      ],
      detectedFormat: 'tabular_sipanggar',
      sheetName: '',
      totalRawRows: 0,
    };
  }
  if (file.size <= 0 || file.size > MAX_SPREADSHEET_BYTES) {
    return {
      items: [],
      warnings: [],
      errors: [
        'Ukuran berkas tidak valid atau melebihi batas maksimum 10 MB.',
      ],
      detectedFormat: 'tabular_sipanggar',
      sheetName: '',
      totalRawRows: 0,
    };
  }
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array' });
  return parseWorkbookObject(workbook);
}

export function normalizeGoogleSheetsCsvUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  if (!trimmed) return '';

  // Format Publish-to-Web: .../d/e/<PUB_ID>/pubhtml -> .../pub?output=csv
  if (/docs\.google\.com\/spreadsheets\/d\/e\//i.test(trimmed)) {
    if (/output=csv/i.test(trimmed)) return trimmed;
    const base = trimmed.split('?')[0].replace(/\/pubhtml$/i, '/pub');
    const gidMatch = trimmed.match(/gid=(\d+)/i);
    return gidMatch
      ? `${base}?gid=${gidMatch[1]}&single=true&output=csv`
      : `${base}?output=csv`;
  }

  // Format standar Google Sheets: .../d/<ID>/edit#gid=<GID>
  const stdMatch = trimmed.match(/docs\.google\.com\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/i);
  if (stdMatch) {
    const sheetId = stdMatch[1];
    const gidMatch = trimmed.match(/gid=(\d+)/i);
    const gid = gidMatch ? gidMatch[1] : '0';
    return `https://docs.google.com/spreadsheets/d/${sheetId}/export?format=csv&gid=${gid}`;
  }

  return trimmed;
}

export async function parseSpreadsheetFromUrl(
  rawUrl: string,
  options?: { cacheBust?: boolean },
): Promise<{
  result: ParsedExcelRowResult;
  sourceLabel: string;
  byteLength: number;
}> {
  const normalizedUrl = normalizeGoogleSheetsCsvUrl(rawUrl);
  if (!normalizedUrl) {
    return {
      result: {
        items: [],
        warnings: [],
        errors: ['Masukkan tautan Google Spreadsheet atau URL CSV terlebih dahulu.'],
        detectedFormat: 'tabular_sipanggar',
        sheetName: '',
        totalRawRows: 0,
      },
      sourceLabel: 'Google Spreadsheet',
      byteLength: 0,
    };
  }

  let fetchUrl = normalizedUrl;
  if (options?.cacheBust) {
    const separator = normalizedUrl.includes('?') ? '&' : '?';
    fetchUrl = `${normalizedUrl}${separator}_cb=${Date.now()}`;
  }

  try {
    const res = await fetch(fetchUrl, { cache: 'no-store' });
    if (!res.ok) {
      return {
        result: {
          items: [],
          warnings: [],
          errors: [
            `Gagal mengambil data spreadsheet (HTTP ${res.status}). Pastikan Google Spreadsheet sudah diatur ke "Publikasikan ke web" (CSV) atau akses "Siapa saja yang memiliki link dapat melihat".`,
          ],
          detectedFormat: 'tabular_sipanggar',
          sheetName: '',
          totalRawRows: 0,
        },
        sourceLabel: fetchUrl,
        byteLength: 0,
      };
    }

    const contentType = res.headers.get('content-type') || '';
    if (contentType.includes('text/html')) {
      return {
        result: {
          items: [],
          warnings: [],
          errors: [
            'Google mengembalikan halaman HTML/Login, bukan data CSV. Gunakan menu File → Bagikan → Publikasikan ke web (pilih format CSV) di Google Sheets, lalu tempel link tersebut di sini.',
          ],
          detectedFormat: 'tabular_sipanggar',
          sheetName: '',
          totalRawRows: 0,
        },
        sourceLabel: fetchUrl,
        byteLength: 0,
      };
    }

    const buffer = await res.arrayBuffer();
    const workbook = XLSX.read(buffer, { type: 'array' });
    const parsed = parseWorkbookObject(workbook);
    return {
      result: parsed,
      sourceLabel: `Google Spreadsheet (${fetchUrl.slice(0, 60)}${fetchUrl.length > 60 ? '…' : ''})`,
      byteLength: buffer.byteLength,
    };
  } catch {
    return {
      result: {
        items: [],
        warnings: [],
        errors: [
          'Browser tidak dapat mengakses URL spreadsheet secara langsung (terkendala izin akses/CORS). Gunakan menu "File → Bagikan → Publikasikan ke web (format CSV)" pada Google Sheets, atau unduh sebagai .xlsx lalu unggah melalui tab Unggah File.',
        ],
        detectedFormat: 'tabular_sipanggar',
        sheetName: '',
        totalRawRows: 0,
      },
      sourceLabel: fetchUrl,
      byteLength: 0,
    };
  }
}

interface LpjParseContext {
  currentProgKode: string;
  currentProgNama: string;
  currentKegKode: string;
  currentKegNama: string;
  currentSubKode: string;
  currentSubNama: string;
}

interface InternalParseResult extends ParsedExcelRowResult {
  contextOut?: LpjParseContext;
}

function parseTabularFormat(
  rows: unknown[][],
  headerRowIdx: number,
  sheetName: string,
): InternalParseResult {
  const headers = rows[headerRowIdx].map(normalizeHeader);
  const findCol = (...candidates: string[]) => findHeaderCol(headers, ...candidates);

  const findNameCol = (...candidates: string[]) =>
    findHeaderCol(
      headers.map((h) => (h.includes('kode') ? '' : h)),
      ...candidates,
    );

  const colProgKode = findCol('programkode', 'kodeprogram');
  const colProgNama = findNameCol('programnama', 'namaprogram', 'program');
  const colKegKode = findCol('kegiatankode', 'kodekegiatan');
  const colKegNama = findNameCol('kegiatannama', 'namakegiatan', 'kegiatan');
  const colSubKode = findCol('subkegiatankode', 'kodesubkegiatan');
  const colSubNama = findNameCol('subkegiatannama', 'namasubkegiatan', 'subkegiatan');
  const colRekKode = findCol('rekeningkode', 'koderekening');
  const colUraian = findCol('uraian', 'uraianbelanja');
  const colSumber = findCol('sumberdana', 'sumber');
  const colInduk = findCol('anggaraninduk', 'paguinduk', 'induk');
  const colPerg2 = findCol('anggaranpergeseran2', 'pergeseran2', 'pergeseran');
  const colPerub = findCol('anggaranperubahan', 'paguperubahan', 'perubahan');
  const colSpj = findCol('realisasispj', 'jumlahspj', 'realisasi', 'spj');

  const errors: string[] = [];
  const warnings: string[] = [];
  const items: RekeningItem[] = [];
  let skippedSubtotals = 0;

  let lastProgKode = '';
  let lastProgNama = '';
  let lastKegKode = '';
  let lastKegNama = '';
  let lastSubKode = '';
  let lastSubNama = '';

  if (colRekKode === -1 || colUraian === -1) {
    errors.push('Kolom wajib "Rekening Kode" dan "Uraian" tidak ditemukan pada baris header.');
    return {
      items: [],
      warnings,
      errors,
      detectedFormat: 'tabular_sipanggar',
      sheetName,
      totalRawRows: rows.length,
    };
  }

  for (let i = headerRowIdx + 1; i < rows.length; i++) {
    const row = rows[i];
    if (!row || row.every((c) => String(c ?? '').trim() === '')) continue;

    const rawRek = String(row[colRekKode] ?? '').trim();
    const uraian = String(row[colUraian] ?? '').trim();
    if (!rawRek && !uraian) continue;

    // Ekstrak konteks Program/Kegiatan/Subkegiatan lebih dulu (termasuk jika baris ini merupakan sel merged/subtotal)
    const rawProgKode = colProgKode !== -1 ? String(row[colProgKode] ?? '').trim() : '';
    const progParts = parseApbdCodeParts(rawProgKode);
    const rawProgNama = colProgNama !== -1 ? String(row[colProgNama] ?? '').trim() : '';

    const rawKegKode = colKegKode !== -1 ? String(row[colKegKode] ?? '').trim() : '';
    const kegParts = parseApbdCodeParts(rawKegKode);
    const rawKegNama = colKegNama !== -1 ? String(row[colKegNama] ?? '').trim() : '';

    const rawSubKode = colSubKode !== -1 ? String(row[colSubKode] ?? '').trim() : '';
    const subParts = parseApbdCodeParts(rawSubKode);
    const rawSubNama = colSubNama !== -1 ? String(row[colSubNama] ?? '').trim() : '';

    const progKodeFromCol =
      progParts.length >= 3 && !(progParts[0] === '5' && /^[1-4]$/.test(progParts[1]))
        ? progParts.slice(0, 3).join(' ')
        : OFFICIAL_PROGRAM_NAMES[rawProgKode]
          ? rawProgKode
          : '';
    const progKodeFromSub =
      subParts.length >= 3 && !(subParts[0] === '5' && /^[1-4]$/.test(subParts[1]))
        ? subParts.slice(0, 3).join(' ')
        : '';
    const progKodeFromKeg =
      kegParts.length >= 3 && !(kegParts[0] === '5' && /^[1-4]$/.test(kegParts[1]))
        ? kegParts.slice(0, 3).join(' ')
        : '';
    const progKodeFromName = rawProgNama ? findOfficialProgramCodeByName(rawProgNama) : '';

    const resolvedProgKode =
      progKodeFromCol ||
      progKodeFromSub ||
      progKodeFromKeg ||
      progKodeFromName ||
      lastProgKode;

    if (resolvedProgKode && resolvedProgKode !== lastProgKode) {
      lastProgKode = resolvedProgKode;
      lastProgNama = OFFICIAL_PROGRAM_NAMES[resolvedProgKode] || rawProgNama || '';
      lastKegKode = '';
      lastKegNama = '';
      lastSubKode = '';
      lastSubNama = '';
    } else if (rawProgNama && !lastProgNama) {
      lastProgNama = rawProgNama;
    }

    const normalizedKegParts =
      kegParts.length >= 5
        ? normalizeHierarchyParts(kegParts.slice(0, 5))
        : subParts.length >= 5
          ? normalizeHierarchyParts(subParts.slice(0, 5))
          : [];

    const resolvedKegKode =
      (normalizedKegParts.length === 5 ? normalizedKegParts.join(' ') : rawKegKode) ||
      lastKegKode ||
      (resolvedProgKode ? `${resolvedProgKode} 2 01` : '');

    if (resolvedKegKode && resolvedKegKode !== lastKegKode) {
      lastKegKode = resolvedKegKode;
      lastKegNama = rawKegNama || lastKegNama;
      lastSubKode = '';
      lastSubNama = '';
    } else if (rawKegNama) {
      lastKegNama = rawKegNama;
    }

    const normalizedSubParts =
      subParts.length === 6 ? normalizeHierarchyParts(subParts) : [];
    const subNamaChangedWithoutCode =
      !rawSubKode &&
      rawSubNama &&
      lastSubNama &&
      rawSubNama.trim().toLowerCase() !== lastSubNama.trim().toLowerCase();

    const resolvedSubKode =
      (normalizedSubParts.length === 6 ? normalizedSubParts.join(' ') : rawSubKode) ||
      (subNamaChangedWithoutCode ? `${resolvedKegKode}-S${i}` : lastSubKode) ||
      (resolvedKegKode ? `${resolvedKegKode} 01` : '');

    if (resolvedSubKode && resolvedSubKode !== lastSubKode) {
      lastSubKode = resolvedSubKode;
      lastSubNama = rawSubNama || lastSubNama;
    } else if (rawSubNama) {
      lastSubNama = rawSubNama;
    }

    if (isSummaryOrTotalRow(uraian) || isSummaryOrTotalRow(rawRek)) {
      skippedSubtotals += 1;
      continue;
    }

    const rekParts = parseApbdCodeParts(rawRek);
    if (rekParts.length > 0 && classifyApbdCode(rekParts) !== 'leaf_rekening') {
      // Baris rekap/subtotal program, kegiatan, subkegiatan, atau induk rekening tidak boleh dijumlahkan ulang
      skippedSubtotals += 1;
      continue;
    }
    const rekKode = rekParts.length === 6 ? rekParts.join(' ') : rawRek;

    const programKode = resolvedProgKode;
    const programNama =
      OFFICIAL_PROGRAM_NAMES[programKode] || rawProgNama || lastProgNama || 'PROGRAM LAINNYA';

    const kegiatanKode = resolvedKegKode;
    const kegiatanNama = rawKegNama || lastKegNama || 'Kegiatan Umum';
    const subKegiatanKode = resolvedSubKode;
    const subKegiatanNama = rawSubNama || lastSubNama || 'Subkegiatan Umum';

    const sumberDana = normalizeSumberDana(colSumber !== -1 ? row[colSumber] : '');
    const anggaranInduk = colInduk !== -1 ? parseIndoNumber(row[colInduk]) : 0;
    const anggaranPergeseran2 =
      colPerg2 !== -1 ? parseIndoNumber(row[colPerg2]) : anggaranInduk;
    const anggaranPerubahan =
      colPerub !== -1 ? parseIndoNumber(row[colPerub]) : anggaranPergeseran2;
    const realisasiSpj = colSpj !== -1 ? parseIndoNumber(row[colSpj]) : 0;

    if (realisasiSpj > anggaranPerubahan && anggaranPerubahan > 0) {
      warnings.push(
        `Baris ${i + 1} (${uraian}): Realisasi SPJ melebihi pagu perubahan.`,
      );
    }

    const kat = inferKategori(rekKode);
    items.push({
      id: `imp-${i}-${subKegiatanKode.replace(/\s+/g, '')}-${rekKode.replace(/\s+/g, '')}`,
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
      rekeningKode: rekKode,
      uraian,
      sumberDana,
      anggaranInduk,
      anggaranPergeseran2,
      anggaranPerubahan,
      realisasiSpj,
    });
  }

  if (skippedSubtotals > 0) {
    warnings.unshift(
      `${skippedSubtotals} baris subtotal/rekap otomatis dilewati agar tidak terjadi penghitungan ganda pada total pagu.`,
    );
  }

  if (items.length === 0) {
    errors.push('Tidak ada baris rekening belanja yang valid ditemukan pada file.');
  }

  return {
    items,
    warnings,
    errors,
    detectedFormat: 'tabular_sipanggar',
    sheetName,
    totalRawRows: rows.length,
  };
}

function extractRowCodeParts(row: unknown[], preferredKodeCol: number): {
  parts: string[];
  codeColEndIdx: number;
} {
  if (preferredKodeCol !== -1) {
    const direct = parseApbdCodeParts(row[preferredKodeCol]);
    if (direct.length > 0) {
      return { parts: direct, codeColEndIdx: preferredKodeCol };
    }
  }

  // Cek kolom awal secara langsung (hingga kolom indeks 8 jika ada kolom No/kosong)
  for (let col = 0; col <= Math.min(8, row.length - 1); col++) {
    const direct = parseApbdCodeParts(row[col]);
    if (direct.length >= 2) {
      return { parts: direct, codeColEndIdx: col };
    }
  }

  // Fallback jika kode terpecah menjadi beberapa kolom angka (mis. 5 | 01 | 01 | 2 | 01)
  for (let startCol = 0; startCol < Math.min(5, row.length); startCol++) {
    const first = String(row[startCol] ?? '').trim();
    if (first !== '5') continue;

    const leadingTokens: string[] = ['5'];
    let lastIdx = startCol;
    for (let col = startCol + 1; col < Math.min(startCol + 8, row.length); col++) {
      const s = String(row[col] ?? '').trim();
      if (!s) continue;
      if (/^\d{1,5}$/.test(s)) {
        leadingTokens.push(s);
        lastIdx = col;
        if (leadingTokens.length === 6) break;
      } else {
        break;
      }
    }
    const expanded = expandSquishedHierarchyTokens(leadingTokens);
    const isSplitBelanja =
      expanded.length >= 2 &&
      /^[1-4]$/.test(expanded[1]) &&
      (expanded.length === 2 || /^\d{2}$/.test(expanded[2]));
    const isSplitHierarchy =
      (expanded.length >= 3 &&
        /^\d{2}$/.test(expanded[1]) &&
        /^\d{2}$/.test(expanded[2])) ||
      (expanded.length >= 5 &&
        /^\d{1,2}$/.test(expanded[1]) &&
        /^\d{1,2}$/.test(expanded[2]) &&
        /^[12]$/.test(expanded[3] || '') &&
        /^\d{1,2}$/.test(expanded[4] || ''));

    if (isSplitBelanja || isSplitHierarchy) {
      return { parts: expanded, codeColEndIdx: lastIdx };
    }
  }

  return { parts: [], codeColEndIdx: -1 };
}

/**
 * Memulihkan baris subkegiatan/kegiatan yang kehilangan digit '5' di awal (atau terdahului kolom No "1")
 * dengan mencocokkan pola segmen terhadap program resmi/aktif (5 XX XX [1|2] XX XX).
 */
function recoverMissingLeadingFiveHierarchy(
  row: unknown[],
  currentProgKode: string,
  uraianText: string,
): { parts: string[]; kind: 'kegiatan' | 'subkegiatan' } | null {
  if (!uraianText || isSummaryOrTotalRow(uraianText)) return null;
  if (
    /^(belanja|honorarium|uang|tunjangan|gaji|iuran|jasa\s+tenaga|alat\s+tulis|atk\b|kertas|bahan|makanan|perjalanan)/i.test(
      uraianText.trim(),
    )
  ) {
    return null;
  }

  const numStream: string[] = [];
  for (let col = 0; col < Math.min(8, row.length); col++) {
    const cell = String(row[col] ?? '').trim();
    if (!cell) continue;
    const cleaned = cell.replace(/[.\-_/]+/g, ' ').replace(/\s+/g, ' ').trim();
    if (/^\d+(\s+\d+)*$/.test(cleaned)) {
      for (const tok of cleaned.split(' ')) {
        if (/^\d{1,2}$/.test(tok)) numStream.push(tok);
      }
    } else if (numStream.length > 0) {
      break;
    }
  }

  if (numStream.length < 4) return null;

  const activeProgParts = currentProgKode.split(' ');
  const tryMatchWindow = (startIdx: number): { parts: string[]; kind: 'kegiatan' | 'subkegiatan' } | null => {
    const slice = numStream.slice(startIdx);
    // Pola A: [prog1, prog2, 1|2, kegNum, subNum] (kehilangan '5' saja)
    if (slice.length >= 5 && /^[12]$/.test(slice[2])) {
      const s1 = slice[0].padStart(2, '0');
      const s2 = slice[1].padStart(2, '0');
      const candidateProg = `5 ${s1} ${s2}`;
      if (
        candidateProg === currentProgKode ||
        Boolean(OFFICIAL_PROGRAM_NAMES[candidateProg])
      ) {
        return {
          parts: ['5', s1, s2, slice[2], slice[3].padStart(2, '0'), slice[4].padStart(2, '0')],
          kind: 'subkegiatan',
        };
      }
    }
    // Pola B: [prog2, 1|2, kegNum, subNum] (kehilangan '5' dan 'prog1' pada program aktif)
    if (
      activeProgParts.length === 3 &&
      slice.length >= 4 &&
      /^[12]$/.test(slice[1]) &&
      slice[0].padStart(2, '0') === activeProgParts[2]
    ) {
      return {
        parts: [
          '5',
          activeProgParts[1],
          activeProgParts[2],
          slice[1],
          slice[2].padStart(2, '0'),
          slice[3].padStart(2, '0'),
        ],
        kind: 'subkegiatan',
      };
    }
    return null;
  };

  for (let offset = 0; offset <= Math.min(2, numStream.length - 4); offset++) {
    const matched = tryMatchWindow(offset);
    if (matched) return matched;
  }

  return null;
}

function parseHierarchicalLpjFormat(
  rows: unknown[][],
  sheetName: string,
  headerDetection: { headerEndRowIdx: number; mapping: ColumnMapping } | null,
  initialContext?: LpjParseContext,
): InternalParseResult {
  const items: RekeningItem[] = [];
  const warnings: string[] = [];
  const errors: string[] = [];

  let currentProgKode = initialContext?.currentProgKode ?? '';
  let currentProgNama = initialContext?.currentProgNama ?? '';
  let currentKegKode = initialContext?.currentKegKode ?? '';
  let currentKegNama = initialContext?.currentKegNama ?? '';
  let currentSubKode = initialContext?.currentSubKode ?? '';
  let currentSubNama = initialContext?.currentSubNama ?? '';
  let lastLeafItem: RekeningItem | null = null;
  let skippedHierarchySubtotals = 0;

  const startRow = headerDetection ? headerDetection.headerEndRowIdx + 1 : 0;
  const mapping = headerDetection?.mapping;

  for (let i = startRow; i < rows.length; i++) {
    const row = rows[i];
    if (!row || row.every((c) => String(c ?? '').trim() === '')) continue;

    const fullText = row.map((c) => String(c ?? '').trim()).filter(Boolean).join(' ');
    if (isSummaryOrTotalRow(fullText)) {
      lastLeafItem = null;
      skippedHierarchySubtotals += 1;
      continue;
    }

    const { parts: rawParts, codeColEndIdx } = extractRowCodeParts(row, mapping?.kode ?? -1);

    const uraianText = (() => {
      if (mapping && mapping.uraian !== -1) {
        const val = String(row[mapping.uraian] ?? '').trim();
        if (val) return val;
      }
      const scanStart = Math.max(1, codeColEndIdx + 1);
      for (let col = scanStart; col < row.length; col++) {
        const s = String(row[col] ?? '').trim();
        if (s && !/^[\d.,Rp\-\s]+$/.test(s)) return s;
      }
      // Fallback jika kode rekening dan uraian tergabung dalam 1 sel yang sama
      if (codeColEndIdx >= 0) {
        const rawCodeCell = String(row[codeColEndIdx] ?? '').trim();
        const trailing = rawCodeCell
          .replace(/^[\d.\-\s/]+/, '')
          .trim();
        if (trailing && !/^[\d.,Rp\-\s]+$/.test(trailing)) {
          return trailing;
        }
      }
      return '';
    })();

    // Pulihkan nol di depan yang hilang akibat format angka Excel pada baris PROGRAM (mis. 5 | 1 | 1 -> 5 01 01)
    let parts = rawParts;
    if (
      parts.length === 3 &&
      /^program\b/i.test(uraianText) &&
      (parts[1].length === 1 || parts[2].length === 1)
    ) {
      parts = [parts[0], parts[1].padStart(2, '0'), parts[2].padStart(2, '0')];
    }

    let kind = classifyApbdCode(parts, uraianText);

    // Fallback: jika baris tidak memiliki kode tetapi uraian cocok persis dengan nama program resmi
    if (kind === 'unknown' && uraianText) {
      const matchedProgKode = findOfficialProgramCodeByName(uraianText);
      if (matchedProgKode) {
        parts = matchedProgKode.split(' ');
        kind = 'program';
      }
    }

    // Fallback: pulihkan baris subkegiatan/kegiatan yang kehilangan digit '5' atau terdahului angka No
    if (kind === 'unknown' && currentProgKode) {
      const recovered = recoverMissingLeadingFiveHierarchy(
        row,
        currentProgKode,
        uraianText,
      );
      if (recovered) {
        parts = recovered.parts;
        kind = recovered.kind;
      }
    }

    if (kind === 'program') {
      const normProg = normalizeHierarchyParts(parts.slice(0, 3));
      currentProgKode = normProg.join(' ');
      currentProgNama =
        OFFICIAL_PROGRAM_NAMES[currentProgKode] || uraianText || currentProgNama;
      currentKegKode = '';
      currentKegNama = '';
      currentSubKode = '';
      currentSubNama = '';
      lastLeafItem = null;
      skippedHierarchySubtotals += 1;
      continue;
    }

    if (kind === 'kegiatan') {
      const normKeg = normalizeHierarchyParts(parts.slice(0, 5));
      currentKegKode = normKeg.join(' ');
      currentKegNama = uraianText || currentKegNama;
      const parentProgKode = normKeg.slice(0, 3).join(' ');
      if (/^5\s+\d{2}\s+\d{2}$/.test(parentProgKode) && currentProgKode !== parentProgKode) {
        currentProgKode = parentProgKode;
        currentProgNama =
          OFFICIAL_PROGRAM_NAMES[currentProgKode] ||
          `Program ${currentProgKode}`;
      }
      currentSubKode = '';
      currentSubNama = '';
      lastLeafItem = null;
      skippedHierarchySubtotals += 1;
      continue;
    }

    if (kind === 'subkegiatan') {
      const normSub = normalizeHierarchyParts(parts.slice(0, 6));
      currentSubKode = normSub.join(' ');
      currentSubNama =
        uraianText.replace(/^sub[\s.\-_]*kegiatan\s*[:\-]?\s*/i, '').trim() || currentSubNama;
      const parentKegKode = normSub.slice(0, 5).join(' ');
      const parentProgKode = normSub.slice(0, 3).join(' ');
      if (currentKegKode !== parentKegKode) {
        currentKegKode = parentKegKode;
        currentKegNama = currentKegNama || `Kegiatan ${currentKegKode}`;
      }
      if (/^5\s+\d{2}\s+\d{2}$/.test(parentProgKode) && currentProgKode !== parentProgKode) {
        currentProgKode = parentProgKode;
        currentProgNama =
          OFFICIAL_PROGRAM_NAMES[currentProgKode] ||
          `Program ${currentProgKode}`;
      }
      lastLeafItem = null;
      skippedHierarchySubtotals += 1;
      continue;
    }

    if (kind === 'subtotal_belanja') {
      lastLeafItem = null;
      skippedHierarchySubtotals += 1;
      continue;
    }

    // Tangani baris pecahan sumber dana (mis. DAU di bawah DBH pada rekening yang sama dengan sel kode kosong)
    const rawSumberCell =
      mapping && mapping.sumber !== -1 ? String(row[mapping.sumber] ?? '').trim() : '';
    const isSplitFundingRow =
      parts.length === 0 &&
      lastLeafItem !== null &&
      /^(DBH|DAU|PAD|DAK|BKK|DID|DANA\s+(ALOKASI|BAGI)|PENDAPATAN\s+ASLI)/i.test(
        rawSumberCell,
      );

    if (kind === 'leaf_rekening' || isSplitFundingRow) {
      const rekKode = isSplitFundingRow ? lastLeafItem!.rekeningKode : parts.join(' ');
      const uraian = isSplitFundingRow
        ? uraianText || lastLeafItem!.uraian
        : uraianText || 'Belanja Rekening';

      if (isSummaryOrTotalRow(uraian)) {
        lastLeafItem = null;
        skippedHierarchySubtotals += 1;
        continue;
      }

      if (!currentProgKode) {
        warnings.push(`Baris ${i + 1} (${uraian}): Muncul sebelum header Program.`);
        continue;
      }

      let sumberDana = 'Tanpa Keterangan';
      let anggaranInduk = 0;
      let anggaranPergeseran2 = 0;
      let anggaranPerubahan = 0;
      let realisasiSpj = 0;

      if (
        mapping &&
        (mapping.induk !== -1 ||
          mapping.perg2 !== -1 ||
          mapping.perub !== -1 ||
          mapping.spj !== -1)
      ) {
        sumberDana = normalizeSumberDana(
          mapping.sumber !== -1 ? row[mapping.sumber] : '',
        );
        anggaranInduk = mapping.induk !== -1 ? parseIndoNumber(row[mapping.induk]) : 0;
        anggaranPergeseran2 =
          mapping.perg2 !== -1 ? parseIndoNumber(row[mapping.perg2]) : anggaranInduk;
        anggaranPerubahan =
          mapping.perub !== -1
            ? parseIndoNumber(row[mapping.perub])
            : anggaranPergeseran2;
        realisasiSpj = mapping.spj !== -1 ? parseIndoNumber(row[mapping.spj]) : 0;
      } else {
        const scanStart = Math.max(1, codeColEndIdx + 1);
        const textCells = row
          .slice(scanStart)
          .map((c) => String(c ?? '').trim())
          .filter((s) => s.length > 0 && !/^[\d.,Rp\-\s]+$/.test(s));

        sumberDana = normalizeSumberDana(textCells[1] || '');
        const numericCells = row
          .slice(scanStart)
          .filter((c) => {
            const raw = String(c ?? '').trim();
            return raw !== '' && (/^[\d.,Rp\-\s]+$/.test(raw) || typeof c === 'number');
          })
          .map((c) => parseIndoNumber(c));

        anggaranInduk = numericCells[0] ?? 0;
        anggaranPergeseran2 = numericCells[1] ?? anggaranInduk;
        anggaranPerubahan = numericCells[2] ?? anggaranPergeseran2;
        realisasiSpj = numericCells[3] ?? 0;
      }

      const kat = inferKategori(rekKode);
      const newItem: RekeningItem = {
        id: `lpj-${i}-${currentSubKode.replace(/\s+/g, '')}-${rekKode.replace(/\s+/g, '')}`,
        programKode: currentProgKode,
        programNama: OFFICIAL_PROGRAM_NAMES[currentProgKode] || currentProgNama,
        kegiatanKode: currentKegKode || `${currentProgKode} 2 01`,
        kegiatanNama: currentKegNama || 'Kegiatan',
        subKegiatanKode: currentSubKode || `${currentKegKode} 01`,
        subKegiatanNama: currentSubNama || 'Subkegiatan',
        kategoriKode: kat.kategoriKode,
        kategoriNama: kat.kategoriNama,
        subKategoriKode: kat.subKategoriKode,
        subKategoriNama: kat.subKategoriNama,
        rekeningKode: rekKode,
        uraian,
        sumberDana,
        anggaranInduk,
        anggaranPergeseran2,
        anggaranPerubahan,
        realisasiSpj,
      };
      items.push(newItem);
      lastLeafItem = newItem;
    }
  }

  if (skippedHierarchySubtotals > 0 && items.length > 0) {
    warnings.unshift(
      `${skippedHierarchySubtotals} baris subtotal hierarki (Program/Kegiatan/Subkegiatan/Kelompok Belanja) otomatis disaring agar total pagu dan realisasi tidak terhitung ganda.`,
    );
  }

  if (items.length === 0) {
    errors.push(
      'Format kertas kerja Excel tidak dikenali atau belum memiliki baris rincian rekening yang valid. Gunakan Template SIPANGGAR atau format hierarki LPJ.',
    );
  }

  return {
    items,
    warnings,
    errors,
    detectedFormat: 'lpj_hierarki',
    sheetName,
    totalRawRows: rows.length,
    contextOut: {
      currentProgKode,
      currentProgNama,
      currentKegKode,
      currentKegNama,
      currentSubKode,
      currentSubNama,
    },
  };
}

export function downloadExcelTemplate(snapshot: BudgetSnapshot): void {
  const rows = snapshot.items.map((item) => ({
    'Program Kode': sanitizeSpreadsheetText(item.programKode),
    'Program Nama': sanitizeSpreadsheetText(item.programNama),
    'Kegiatan Kode': sanitizeSpreadsheetText(item.kegiatanKode),
    'Kegiatan Nama': sanitizeSpreadsheetText(item.kegiatanNama),
    'Subkegiatan Kode': sanitizeSpreadsheetText(item.subKegiatanKode),
    'Subkegiatan Nama': sanitizeSpreadsheetText(item.subKegiatanNama),
    'Rekening Kode': sanitizeSpreadsheetText(item.rekeningKode),
    'Uraian': sanitizeSpreadsheetText(item.uraian),
    'Sumber Dana': sanitizeSpreadsheetText(item.sumberDana),
    'Anggaran Induk': item.anggaranInduk,
    'Anggaran Pergeseran 2': item.anggaranPergeseran2,
    'Anggaran Perubahan': item.anggaranPerubahan,
    'Realisasi SPJ': item.realisasiSpj,
  }));

  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet(rows);
  ws['!cols'] = [
    { wch: 12 },
    { wch: 48 },
    { wch: 16 },
    { wch: 46 },
    { wch: 18 },
    { wch: 48 },
    { wch: 20 },
    { wch: 36 },
    { wch: 18 },
    { wch: 18 },
    { wch: 22 },
    { wch: 20 },
    { wch: 18 },
  ];
  XLSX.utils.book_append_sheet(wb, ws, 'Rincian Rekening');
  XLSX.writeFile(wb, `Template_Kertas_Kerja_SIPANGGAR_BAPPERIDA_${snapshot.tahunAnggaran}.xlsx`);
}

export function exportLaporanExcel(
  snapshot: BudgetSnapshot,
  phase: BudgetPhase,
  settings: AppSettings,
): void {
  const wb = XLSX.utils.book_new();
  const totals = summarizeGlobals(snapshot.items, phase);
  const programs = summarizePrograms(snapshot.items, phase);
  const subkegiatans = summarizeSubkegiatan(
    snapshot.items,
    phase,
    settings.ambangRealisasiBaik,
  );

  // Sheet 1: Ringkasan Program
  const ringkasanHeader = [
    ['LAPORAN PEMANTAUAN ANGGARAN DAN REALISASI KEUANGAN (SIPANGGAR)'],
    [settings.namaInstansi],
    [`Tahun Anggaran ${snapshot.tahunAnggaran} | Fase: ${getPhaseLabel(phase)}`],
    [],
    ['Total Pagu Aktif', totals.paguAktif],
    ['Total Realisasi SPJ', totals.realisasi],
    ['Sisa Anggaran', totals.sisa],
    ['Persentase Realisasi (%)', Number(totals.persentase.toFixed(2))],
    [],
    [
      'Kode Program',
      'Nama Program',
      'Pagu Induk',
      'Pagu Pergeseran II',
      'Pagu Perubahan',
      'Pagu Aktif',
      'Realisasi SPJ',
      'Sisa Anggaran',
      'Persentase (%)',
    ],
    ...programs.map((p) => [
      p.kode,
      p.nama,
      p.anggaranInduk,
      p.anggaranPergeseran2,
      p.anggaranPerubahan,
      p.paguAktif,
      p.realisasi,
      p.sisa,
      Number(p.persentase.toFixed(2)),
    ]),
  ];
  const wsProg = XLSX.utils.aoa_to_sheet(ringkasanHeader);
  wsProg['!cols'] = [
    { wch: 14 },
    { wch: 62 },
    { wch: 18 },
    { wch: 18 },
    { wch: 18 },
    { wch: 18 },
    { wch: 18 },
    { wch: 18 },
    { wch: 14 },
  ];
  XLSX.utils.book_append_sheet(wb, wsProg, 'Ringkasan Program');

  // Sheet 2: Monitoring Subkegiatan
  const wsSub = XLSX.utils.json_to_sheet(
    subkegiatans.map((s, idx) => ({
      No: idx + 1,
      Program: sanitizeSpreadsheetText(s.programNama),
      Kegiatan: sanitizeSpreadsheetText(s.kegiatanNama),
      'Kode Subkegiatan': sanitizeSpreadsheetText(s.kode),
      Subkegiatan: sanitizeSpreadsheetText(s.nama),
      'Pagu Aktif': s.paguAktif,
      'Realisasi SPJ': s.realisasi,
      'Sisa Anggaran': s.sisa,
      'Persentase (%)': Number(s.persentase.toFixed(2)),
      Status: getStatusLabel(s.status),
    })),
  );
  wsSub['!cols'] = [
    { wch: 5 },
    { wch: 42 },
    { wch: 42 },
    { wch: 18 },
    { wch: 46 },
    { wch: 18 },
    { wch: 18 },
    { wch: 18 },
    { wch: 14 },
    { wch: 20 },
  ];
  XLSX.utils.book_append_sheet(wb, wsSub, 'Monitoring Subkegiatan');

  // Sheet 3: Rincian Rekening
  const wsRek = XLSX.utils.json_to_sheet(
    snapshot.items.map((item) => {
      const pagu = getPaguByPhase(item, phase);
      return {
        'Program Kode': sanitizeSpreadsheetText(item.programKode),
        'Program Nama': sanitizeSpreadsheetText(item.programNama),
        'Kegiatan Kode': sanitizeSpreadsheetText(item.kegiatanKode),
        'Kegiatan Nama': sanitizeSpreadsheetText(item.kegiatanNama),
        'Subkegiatan Kode': sanitizeSpreadsheetText(item.subKegiatanKode),
        'Subkegiatan Nama': sanitizeSpreadsheetText(item.subKegiatanNama),
        'Rekening Kode': sanitizeSpreadsheetText(item.rekeningKode),
        'Uraian': sanitizeSpreadsheetText(item.uraian),
        'Sumber Dana': sanitizeSpreadsheetText(item.sumberDana),
        'Anggaran Induk': item.anggaranInduk,
        'Anggaran Pergeseran 2': item.anggaranPergeseran2,
        'Anggaran Perubahan': item.anggaranPerubahan,
        'Pagu Aktif': pagu,
        'Realisasi SPJ': item.realisasiSpj,
        'Sisa Pagu': pagu - item.realisasiSpj,
      };
    }),
  );
  XLSX.utils.book_append_sheet(wb, wsRek, 'Rincian Rekening');

  // Sheet 4: Rekonsiliasi Kas jika tersedia
  if (snapshot.cashReconciliation) {
    const cr = snapshot.cashReconciliation;
    const wsKas = XLSX.utils.aoa_to_sheet([
      ['REKONSILIASI KAS BENDAHARA PENGELUARAN'],
      ['Uraian Penerimaan', 'Jumlah (Rp)', 'Uraian Pengeluaran', 'Jumlah (Rp)'],
      ['Penerimaan SP2D (LS + UP/GU/TU)', cr.penerimaanSp2d, 'Pengeluaran SPJ (LS + UP/GU/TU)', cr.pengeluaranSpj],
      ['Pajak PPN', cr.pajakPpn, 'Penyetoran Pajak PPN', cr.penyetoranPpn],
      ['Pajak PPh-21', cr.pajakPph21, 'Penyetoran Pajak PPh-21', cr.penyetoranPph21],
      ['Pajak PPh-22', cr.pajakPph22, 'Penyetoran Pajak PPh-22', cr.penyetoranPph22],
      ['Pajak PPh-23', cr.pajakPph23, 'Penyetoran Pajak PPh-23', cr.penyetoranPph23],
      ['Lain-lain (Catering)', cr.lainLainCatering, 'Penyetoran Lain-lain (Catering)', cr.penyetoranCatering],
      ['CP Penerimaan', cr.cpPenerimaan, 'CP Pengeluaran / UYHD', cr.cpPengeluaran + cr.uyhd],
      ['Jumlah Penerimaan', cr.jumlahPenerimaan, 'Jumlah Pengeluaran', cr.jumlahPengeluaran],
      ['Saldo Kas Akhir Periode', cr.saldoKas, 'Pengguna Anggaran', cr.penggunaAnggaranNama],
    ]);
    wsKas['!cols'] = [{ wch: 34 }, { wch: 18 }, { wch: 34 }, { wch: 24 }];
    XLSX.utils.book_append_sheet(wb, wsKas, 'Rekonsiliasi Kas');
  }

  XLSX.writeFile(
    wb,
    `Laporan_SIPANGGAR_${snapshot.tahunAnggaran}.xlsx`,
  );
}

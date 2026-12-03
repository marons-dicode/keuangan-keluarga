import { google, sheets_v4 } from "googleapis";

export class GoogleSheetsConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "GoogleSheetsConfigError";
  }
}

export const SHEET_SCHEMAS = {
  Rekening: ["id", "nama_rekening", "tipe", "saldo_eksisting", "updated_at"],
  Transaksi: [
    "id",
    "tanggal",
    "tipe_transaksi",
    "nama_item",
    "nominal",
    "kategori",
    "jenis_fr",
    "rekening_id",
    "catatan",
  ],
  Hutang: [
    "id",
    "pihak",
    "nominal_awal",
    "sisa_hutang",
    "cicilan_bulanan",
    "kategori_hutang",
    "jatuh_tempo",
    "keterangan",
  ],
  Uang_Titipan: [
    "id",
    "nama_penitip",
    "nominal",
    "rekening_id",
    "keterangan",
    "status",
  ],
  Pengaturan: [
    "persen_investasi_aman",
    "persen_cadangan_hutang",
    "persen_biaya_hidup",
    "target_bulan_cadangan",
  ],
} as const;

export type SheetName = keyof typeof SHEET_SCHEMAS;

function getCredentials() {
  const clientEmail = process.env.GOOGLE_CLIENT_EMAIL?.trim();
  const privateKeyRaw = process.env.GOOGLE_PRIVATE_KEY;
  const sheetId = process.env.GOOGLE_SHEET_ID?.trim();

  if (!clientEmail || !privateKeyRaw || !sheetId) {
    const missing: string[] = [];
    if (!clientEmail) missing.push("GOOGLE_CLIENT_EMAIL");
    if (!privateKeyRaw) missing.push("GOOGLE_PRIVATE_KEY");
    if (!sheetId) missing.push("GOOGLE_SHEET_ID");
    throw new GoogleSheetsConfigError(
      `Konfigurasi Google Sheets belum lengkap. Environment variable yang belum diisi: ${missing.join(", ")}.`
    );
  }

  const privateKey = privateKeyRaw.replace(/\\n/g, "\n");
  return { clientEmail, privateKey, sheetId };
}

let cachedClient: sheets_v4.Sheets | null = null;

// Cache baca singkat (15 detik) agar tidak boros kuota Google Sheets API
const CACHE_TTL_MS = 15_000;
const sheetCache = new Map<SheetName, { rows: string[][]; expiresAt: number }>();

export function invalidateSheetCache(sheetName?: SheetName): void {
  if (sheetName) {
    sheetCache.delete(sheetName);
  } else {
    sheetCache.clear();
  }
}

export function getSpreadsheetId(): string {
  const { sheetId } = getCredentials();
  return sheetId;
}

export function getSheetsClient(): sheets_v4.Sheets {
  const { clientEmail, privateKey } = getCredentials();
  if (cachedClient) return cachedClient;

  const auth = new google.auth.JWT({
    email: clientEmail,
    key: privateKey,
    scopes: ["https://www.googleapis.com/auth/spreadsheets"],
  });

  cachedClient = google.sheets({ version: "v4", auth });
  return cachedClient;
}

export async function readSheetRows(sheetName: SheetName): Promise<string[][]> {
  const now = Date.now();
  const cached = sheetCache.get(sheetName);
  if (cached && cached.expiresAt > now) {
    return cached.rows;
  }

  const sheets = getSheetsClient();
  const spreadsheetId = getSpreadsheetId();

  const res = await sheets.spreadsheets.values.get({
    spreadsheetId,
    range: `${sheetName}!A2:Z`,
  });

  const rows = (res.data.values as string[][] | undefined) ?? [];
  sheetCache.set(sheetName, { rows, expiresAt: now + CACHE_TTL_MS });
  return rows;
}

/**
 * Membaca beberapa sheet sekaligus dalam 1 panggilan API (batchGet)
 * untuk menghemat kuota Read Requests Google Sheets API.
 */
export async function readMultipleSheetsRows(
  sheetNames: SheetName[]
): Promise<Record<SheetName, string[][]>> {
  const now = Date.now();
  const result = {} as Record<SheetName, string[][]>;
  const missingNames: SheetName[] = [];

  for (const name of sheetNames) {
    const cached = sheetCache.get(name);
    if (cached && cached.expiresAt > now) {
      result[name] = cached.rows;
    } else {
      missingNames.push(name);
    }
  }

  if (missingNames.length === 0) {
    return result;
  }

  const sheets = getSheetsClient();
  const spreadsheetId = getSpreadsheetId();

  const res = await sheets.spreadsheets.values.batchGet({
    spreadsheetId,
    ranges: missingNames.map((name) => `${name}!A2:Z`),
  });

  const valueRanges = res.data.valueRanges ?? [];
  missingNames.forEach((name, idx) => {
    const rows = (valueRanges[idx]?.values as string[][] | undefined) ?? [];
    sheetCache.set(name, { rows, expiresAt: now + CACHE_TTL_MS });
    result[name] = rows;
  });

  return result;
}

export async function appendSheetRow(
  sheetName: SheetName,
  values: (string | number)[]
): Promise<void> {
  const sheets = getSheetsClient();
  const spreadsheetId = getSpreadsheetId();

  await sheets.spreadsheets.values.append({
    spreadsheetId,
    range: `${sheetName}!A:Z`,
    valueInputOption: "USER_ENTERED",
    insertDataOption: "INSERT_ROWS",
    requestBody: {
      values: [values.map((v) => String(v))],
    },
  });

  invalidateSheetCache(sheetName);
}

export async function updateSheetRow(
  sheetName: SheetName,
  rowIndex1Based: number,
  values: (string | number)[]
): Promise<void> {
  const sheets = getSheetsClient();
  const spreadsheetId = getSpreadsheetId();
  const colCount = SHEET_SCHEMAS[sheetName].length;
  const endCol = String.fromCharCode(64 + colCount);

  await sheets.spreadsheets.values.update({
    spreadsheetId,
    range: `${sheetName}!A${rowIndex1Based}:${endCol}${rowIndex1Based}`,
    valueInputOption: "USER_ENTERED",
    requestBody: {
      values: [values.map((v) => String(v))],
    },
  });

  invalidateSheetCache(sheetName);
}

export async function deleteSheetRow(
  sheetName: SheetName,
  rowIndex1Based: number
): Promise<void> {
  const sheets = getSheetsClient();
  const spreadsheetId = getSpreadsheetId();

  const meta = await sheets.spreadsheets.get({
    spreadsheetId,
    fields: "sheets.properties",
  });

  const targetSheet = meta.data.sheets?.find(
    (s) => s.properties?.title === sheetName
  );
  const numericSheetId = targetSheet?.properties?.sheetId;

  if (numericSheetId === undefined || numericSheetId === null) {
    throw new Error(`Sheet "${sheetName}" tidak ditemukan.`);
  }

  await sheets.spreadsheets.batchUpdate({
    spreadsheetId,
    requestBody: {
      requests: [
        {
          deleteDimension: {
            range: {
              sheetId: numericSheetId,
              dimension: "ROWS",
              startIndex: rowIndex1Based - 1,
              endIndex: rowIndex1Based,
            },
          },
        },
      ],
    },
  });

  invalidateSheetCache(sheetName);
}

import {
  getSheetsClient,
  getSpreadsheetId,
  SHEET_SCHEMAS,
  SheetName,
} from "./google-sheets";

export interface InitResult {
  createdSheets: string[];
  updatedHeaders: string[];
  seededDefaults: string[];
  alreadyReady: boolean;
}

let initializedInProcess = false;
let pendingInitPromise: Promise<InitResult> | null = null;

async function runInitialization(): Promise<InitResult> {
  const sheets = getSheetsClient();
  const spreadsheetId = getSpreadsheetId();

  const meta = await sheets.spreadsheets.get({
    spreadsheetId,
    fields: "sheets.properties(sheetId,title)",
  });

  const existingTitles = new Set(
    (meta.data.sheets ?? [])
      .map((s) => s.properties?.title)
      .filter((t): t is string => Boolean(t))
  );

  const requiredSheets = Object.keys(SHEET_SCHEMAS) as SheetName[];
  const missingSheets = requiredSheets.filter(
    (name) => !existingTitles.has(name)
  );

  const createdSheets: string[] = [];
  if (missingSheets.length > 0) {
    await sheets.spreadsheets.batchUpdate({
      spreadsheetId,
      requestBody: {
        requests: missingSheets.map((title) => ({
          addSheet: {
            properties: {
              title,
              gridProperties: {
                frozenRowCount: 1,
              },
            },
          },
        })),
      },
    });
    createdSheets.push(...missingSheets);
  }

  // Ambil semua header & baris default Pengaturan dalam 1 batchGet (hemat kuota!)
  const batchRes = await sheets.spreadsheets.values.batchGet({
    spreadsheetId,
    ranges: [
      ...requiredSheets.map((name) => `${name}!1:1`),
      "Pengaturan!A2:D2",
    ],
  });

  const valueRanges = batchRes.data.valueRanges ?? [];
  const updatedHeaders: string[] = [];

  for (let i = 0; i < requiredSheets.length; i++) {
    const sheetName = requiredSheets[i];
    const expectedHeaders = [...SHEET_SCHEMAS[sheetName]];
    const currentHeaders = valueRanges[i]?.values?.[0] ?? [];

    const headersMatch =
      expectedHeaders.length === currentHeaders.length &&
      expectedHeaders.every((col, idx) => currentHeaders[idx] === col);

    if (!headersMatch) {
      const endCol = String.fromCharCode(64 + expectedHeaders.length);
      await sheets.spreadsheets.values.update({
        spreadsheetId,
        range: `${sheetName}!A1:${endCol}1`,
        valueInputOption: "RAW",
        requestBody: {
          values: [expectedHeaders],
        },
      });
      updatedHeaders.push(sheetName);
    }
  }

  const seededDefaults: string[] = [];
  const pengaturanRows = valueRanges[requiredSheets.length]?.values;
  if (!pengaturanRows || pengaturanRows.length === 0) {
    await sheets.spreadsheets.values.update({
      spreadsheetId,
      range: "Pengaturan!A2:D2",
      valueInputOption: "USER_ENTERED",
      requestBody: {
        values: [["10", "20", "70", "6"]],
      },
    });
    seededDefaults.push("Pengaturan (10-20-70, target 6 bulan)");
  }

  initializedInProcess = true;

  return {
    createdSheets,
    updatedHeaders,
    seededDefaults,
    alreadyReady:
      createdSheets.length === 0 &&
      updatedHeaders.length === 0 &&
      seededDefaults.length === 0,
  };
}

export async function initializeGoogleSheets(
  forceCheck = false
): Promise<InitResult> {
  if (initializedInProcess && !forceCheck) {
    return {
      createdSheets: [],
      updatedHeaders: [],
      seededDefaults: [],
      alreadyReady: true,
    };
  }

  if (pendingInitPromise && !forceCheck) {
    return pendingInitPromise;
  }

  pendingInitPromise = runInitialization().finally(() => {
    pendingInitPromise = null;
  });

  return pendingInitPromise;
}

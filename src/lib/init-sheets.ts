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

  const updatedHeaders: string[] = [];
  for (const sheetName of requiredSheets) {
    const expectedHeaders = [...SHEET_SCHEMAS[sheetName]];
    const headerRes = await sheets.spreadsheets.values.get({
      spreadsheetId,
      range: `${sheetName}!1:1`,
    });
    const currentHeaders = headerRes.data.values?.[0] ?? [];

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

  // Seed default Pengaturan row (10% Investasi Aman, 20% Cadangan/Hutang, 70% Biaya Hidup, 6 bulan)
  const seededDefaults: string[] = [];
  const pengaturanRes = await sheets.spreadsheets.values.get({
    spreadsheetId,
    range: "Pengaturan!A2:D2",
  });
  if (!pengaturanRes.data.values || pengaturanRes.data.values.length === 0) {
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

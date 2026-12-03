import { NextResponse } from "next/server";
import { GoogleSheetsConfigError } from "@/lib/google-sheets";
import { initializeGoogleSheets } from "@/lib/init-sheets";

export async function POST() {
  try {
    const result = await initializeGoogleSheets(true);
    return NextResponse.json({
      ok: true,
      ...result,
    });
  } catch (error) {
    if (error instanceof GoogleSheetsConfigError) {
      return NextResponse.json(
        { ok: false, code: "CONFIG_MISSING", message: error.message },
        { status: 503 }
      );
    }
    const message =
      error instanceof Error
        ? error.message
        : "Gagal menginisialisasi Google Sheets.";
    return NextResponse.json({ ok: false, message }, { status: 500 });
  }
}

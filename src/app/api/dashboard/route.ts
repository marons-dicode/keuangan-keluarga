import { NextResponse } from "next/server";
import {
  GoogleSheetsConfigError,
  readMultipleSheetsRows,
} from "@/lib/google-sheets";
import { initializeGoogleSheets } from "@/lib/init-sheets";
import { hitungDashboardFR } from "@/lib/fr-engine";
import { listHutang } from "@/lib/repositories/hutang-repo";
import { getPengaturan } from "@/lib/repositories/pengaturan-repo";
import { listRekening } from "@/lib/repositories/rekening-repo";
import { listTitipan } from "@/lib/repositories/titipan-repo";
import { listTransaksi } from "@/lib/repositories/transaksi-repo";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const now = new Date();
    const bulan = Number(searchParams.get("bulan") || now.getMonth() + 1);
    const tahun = Number(searchParams.get("tahun") || now.getFullYear());

    await initializeGoogleSheets();
    await readMultipleSheetsRows([
      "Rekening",
      "Transaksi",
      "Uang_Titipan",
      "Hutang",
      "Pengaturan",
    ]);

    const [rekening, transaksi, titipan, hutang, pengaturan] =
      await Promise.all([
        listRekening(),
        listTransaksi(),
        listTitipan(),
        listHutang(),
        getPengaturan(),
      ]);

    const metrics = hitungDashboardFR({
      bulan,
      tahun,
      rekening,
      transaksi,
      titipan,
      hutang,
      pengaturan,
    });

    return NextResponse.json({ data: metrics });
  } catch (error) {
    if (error instanceof GoogleSheetsConfigError) {
      return NextResponse.json(
        { code: "CONFIG_MISSING", message: error.message },
        { status: 503 }
      );
    }
    return NextResponse.json(
      {
        message:
          error instanceof Error
            ? error.message
            : "Gagal memuat data dashboard.",
      },
      { status: 500 }
    );
  }
}

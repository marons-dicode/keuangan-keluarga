import { NextResponse } from "next/server";
import { GoogleSheetsConfigError } from "@/lib/google-sheets";
import {
  getPengaturan,
  updatePengaturan,
} from "@/lib/repositories/pengaturan-repo";

export async function GET() {
  try {
    const data = await getPengaturan();
    return NextResponse.json({ data });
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
            : "Gagal memuat pengaturan.",
      },
      { status: 500 }
    );
  }
}

export async function PUT(request: Request) {
  try {
    const body = await request.json();
    const persen_investasi_aman = Number(body?.persen_investasi_aman);
    const persen_cadangan_hutang = Number(body?.persen_cadangan_hutang);
    const persen_biaya_hidup = Number(body?.persen_biaya_hidup);
    const target_bulan_cadangan = Number(body?.target_bulan_cadangan);

    if (
      !Number.isFinite(persen_investasi_aman) ||
      !Number.isFinite(persen_cadangan_hutang) ||
      !Number.isFinite(persen_biaya_hidup) ||
      !Number.isFinite(target_bulan_cadangan)
    ) {
      return NextResponse.json(
        { message: "Semua nilai pengaturan harus berupa angka yang valid." },
        { status: 400 }
      );
    }

    const updated = await updatePengaturan({
      persen_investasi_aman,
      persen_cadangan_hutang,
      persen_biaya_hidup,
      target_bulan_cadangan,
    });

    return NextResponse.json({ data: updated });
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
            : "Gagal menyimpan pengaturan.",
      },
      { status: 400 }
    );
  }
}

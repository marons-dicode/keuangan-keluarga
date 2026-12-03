import { NextResponse } from "next/server";
import { GoogleSheetsConfigError } from "@/lib/google-sheets";
import { bayarCicilanHutang } from "@/lib/repositories/hutang-repo";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await request.json();
    const rekening_id = String(body?.rekening_id ?? "").trim();
    const nominal_bayar = Number(body?.nominal_bayar);
    const tanggal = String(body?.tanggal ?? "").trim();
    const catatan = String(body?.catatan ?? "");

    if (!rekening_id) {
      return NextResponse.json(
        { message: "Rekening pembayar wajib dipilih." },
        { status: 400 }
      );
    }
    if (!Number.isFinite(nominal_bayar) || nominal_bayar <= 0) {
      return NextResponse.json(
        { message: "Nominal pembayaran harus lebih besar dari Rp 0." },
        { status: 400 }
      );
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(tanggal)) {
      return NextResponse.json(
        { message: "Format tanggal pembayaran tidak valid." },
        { status: 400 }
      );
    }

    const updated = await bayarCicilanHutang({
      hutang_id: id,
      rekening_id,
      nominal_bayar,
      tanggal,
      catatan,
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
          error instanceof Error ? error.message : "Gagal mencatat cicilan.",
      },
      { status: 500 }
    );
  }
}

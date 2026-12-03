import { NextResponse } from "next/server";
import { GoogleSheetsConfigError } from "@/lib/google-sheets";
import { createHutang, listHutang } from "@/lib/repositories/hutang-repo";
import { listRekening } from "@/lib/repositories/rekening-repo";
import { KategoriHutang } from "@/types/finance";

export async function GET() {
  try {
    const [hutang, rekening] = await Promise.all([
      listHutang(),
      listRekening(),
    ]);
    return NextResponse.json({ data: hutang, rekening });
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
          error instanceof Error ? error.message : "Gagal memuat data hutang.",
      },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const pihak = String(body?.pihak ?? "").trim();
    const nominal_awal = Number(body?.nominal_awal);
    const sisa_hutang =
      body?.sisa_hutang !== undefined ? Number(body.sisa_hutang) : nominal_awal;
    const cicilan_bulanan = Number(body?.cicilan_bulanan ?? 0);
    const kategori_hutang = body?.kategori_hutang as KategoriHutang;
    const jatuh_tempo = String(body?.jatuh_tempo ?? "").trim();
    const keterangan = String(body?.keterangan ?? "");

    if (!pihak) {
      return NextResponse.json(
        { message: "Nama pihak / pemberi pinjaman wajib diisi." },
        { status: 400 }
      );
    }
    if (!Number.isFinite(nominal_awal) || nominal_awal <= 0) {
      return NextResponse.json(
        { message: "Nominal awal hutang harus lebih besar dari Rp 0." },
        { status: 400 }
      );
    }
    if (!Number.isFinite(sisa_hutang) || sisa_hutang < 0) {
      return NextResponse.json(
        { message: "Sisa hutang harus berupa angka 0 atau lebih." },
        { status: 400 }
      );
    }
    if (
      kategori_hutang !== "Hutang Produktif" &&
      kategori_hutang !== "Hutang Konsumtif"
    ) {
      return NextResponse.json(
        { message: "Kategori hutang harus Hutang Produktif atau Hutang Konsumtif." },
        { status: 400 }
      );
    }

    const created = await createHutang({
      pihak,
      nominal_awal,
      sisa_hutang,
      cicilan_bulanan: Number.isFinite(cicilan_bulanan) ? cicilan_bulanan : 0,
      kategori_hutang,
      jatuh_tempo,
      keterangan,
    });

    return NextResponse.json({ data: created }, { status: 201 });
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
          error instanceof Error ? error.message : "Gagal menambah hutang.",
      },
      { status: 500 }
    );
  }
}

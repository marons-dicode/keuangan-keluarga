import { NextResponse } from "next/server";
import { GoogleSheetsConfigError } from "@/lib/google-sheets";
import { listRekening } from "@/lib/repositories/rekening-repo";
import {
  createTransaksi,
  listTransaksi,
} from "@/lib/repositories/transaksi-repo";
import {
  JENIS_SPENDING_FR_OPTIONS,
  JenisSpendingFR,
  KATEGORI_PENDAPATAN_OPTIONS,
  KATEGORI_PENGELUARAN_OPTIONS,
  KategoriPendapatan,
  KategoriPengeluaran,
  TipeTransaksi,
} from "@/types/finance";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const tipeParam = searchParams.get("tipe");
    const bulanParam = searchParams.get("bulan");
    const tahunParam = searchParams.get("tahun");

    const tipe: TipeTransaksi | undefined =
      tipeParam === "Pemasukan" || tipeParam === "Pengeluaran"
        ? tipeParam
        : undefined;

    const bulan = bulanParam ? Number(bulanParam) : undefined;
    const tahun = tahunParam ? Number(tahunParam) : undefined;

    const [transaksi, rekening] = await Promise.all([
      listTransaksi({ tipe, bulan, tahun }),
      listRekening(),
    ]);

    return NextResponse.json({
      data: transaksi,
      rekening,
    });
  } catch (error) {
    if (error instanceof GoogleSheetsConfigError) {
      return NextResponse.json(
        { code: "CONFIG_MISSING", message: error.message },
        { status: 503 }
      );
    }
    const message =
      error instanceof Error
        ? error.message
        : "Gagal mengambil data transaksi.";
    return NextResponse.json({ message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const tanggal = String(body?.tanggal ?? "").trim();
    const tipe_transaksi = body?.tipe_transaksi as TipeTransaksi;
    const nama_item = String(body?.nama_item ?? "").trim();
    const nominal = Number(body?.nominal);
    const kategori = String(body?.kategori ?? "").trim();
    const jenis_fr = String(body?.jenis_fr ?? "").trim();
    const rekening_id = String(body?.rekening_id ?? "").trim();
    const catatan = String(body?.catatan ?? "");

    if (!/^\d{4}-\d{2}-\d{2}$/.test(tanggal)) {
      return NextResponse.json(
        { message: "Format tanggal tidak valid (gunakan YYYY-MM-DD)." },
        { status: 400 }
      );
    }
    if (tipe_transaksi !== "Pemasukan" && tipe_transaksi !== "Pengeluaran") {
      return NextResponse.json(
        { message: "Tipe transaksi harus Pemasukan atau Pengeluaran." },
        { status: 400 }
      );
    }
    if (!nama_item) {
      return NextResponse.json(
        {
          message:
            tipe_transaksi === "Pemasukan"
              ? "Sumber pendapatan wajib diisi."
              : "Nama pengeluaran wajib diisi.",
        },
        { status: 400 }
      );
    }
    if (!Number.isFinite(nominal) || nominal <= 0) {
      return NextResponse.json(
        { message: "Nominal harus lebih besar dari Rp 0." },
        { status: 400 }
      );
    }
    if (!rekening_id) {
      return NextResponse.json(
        { message: "Rekening wajib dipilih." },
        { status: 400 }
      );
    }

    if (tipe_transaksi === "Pengeluaran") {
      if (
        !KATEGORI_PENGELUARAN_OPTIONS.includes(kategori as KategoriPengeluaran)
      ) {
        return NextResponse.json(
          { message: "Kategori pengeluaran tidak valid." },
          { status: 400 }
        );
      }
      if (!JENIS_SPENDING_FR_OPTIONS.includes(jenis_fr as JenisSpendingFR)) {
        return NextResponse.json(
          { message: "Jenis Spending Financial Revolution tidak valid." },
          { status: 400 }
        );
      }
    } else {
      if (
        !KATEGORI_PENDAPATAN_OPTIONS.includes(kategori as KategoriPendapatan)
      ) {
        return NextResponse.json(
          { message: "Kategori pendapatan tidak valid." },
          { status: 400 }
        );
      }
    }

    const created = await createTransaksi({
      tanggal,
      tipe_transaksi,
      nama_item,
      nominal,
      kategori,
      jenis_fr,
      rekening_id,
      catatan,
    });

    return NextResponse.json({ data: created }, { status: 201 });
  } catch (error) {
    if (error instanceof GoogleSheetsConfigError) {
      return NextResponse.json(
        { code: "CONFIG_MISSING", message: error.message },
        { status: 503 }
      );
    }
    const message =
      error instanceof Error ? error.message : "Gagal menyimpan transaksi.";
    return NextResponse.json({ message }, { status: 500 });
  }
}

import { NextResponse } from "next/server";
import { GoogleSheetsConfigError } from "@/lib/google-sheets";
import { listRekening } from "@/lib/repositories/rekening-repo";
import { createTitipan, listTitipan } from "@/lib/repositories/titipan-repo";
import { StatusTitipan } from "@/types/finance";

export async function GET() {
  try {
    const [titipan, rekening] = await Promise.all([
      listTitipan(),
      listRekening(),
    ]);
    const totalSaldoEksisting = rekening.reduce(
      (sum, r) => sum + r.saldo_eksisting,
      0
    );
    const totalTitipanAktif = titipan
      .filter((t) => t.status === "Sedang Dipegang")
      .reduce((sum, t) => sum + t.nominal, 0);

    return NextResponse.json({
      data: titipan,
      rekening,
      summary: {
        totalSaldoEksisting,
        totalTitipanAktif,
        totalUangBersih: totalSaldoEksisting - totalTitipanAktif,
      },
    });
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
            : "Gagal memuat data uang titipan.",
      },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const nama_penitip = String(body?.nama_penitip ?? "").trim();
    const nominal = Number(body?.nominal);
    const rekening_id = String(body?.rekening_id ?? "").trim();
    const keterangan = String(body?.keterangan ?? "");
    const status = (body?.status as StatusTitipan) || "Sedang Dipegang";

    if (!nama_penitip) {
      return NextResponse.json(
        { message: "Nama penitip wajib diisi." },
        { status: 400 }
      );
    }
    if (!Number.isFinite(nominal) || nominal <= 0) {
      return NextResponse.json(
        { message: "Nominal uang titipan harus lebih besar dari Rp 0." },
        { status: 400 }
      );
    }
    if (!rekening_id) {
      return NextResponse.json(
        { message: "Rekening penyimpanan wajib dipilih." },
        { status: 400 }
      );
    }

    const created = await createTitipan({
      nama_penitip,
      nominal,
      rekening_id,
      keterangan,
      status,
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
          error instanceof Error
            ? error.message
            : "Gagal menambah uang titipan.",
      },
      { status: 500 }
    );
  }
}

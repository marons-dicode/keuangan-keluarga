import { NextResponse } from "next/server";
import { GoogleSheetsConfigError } from "@/lib/google-sheets";
import {
  createRekening,
  getTotalUangTitipanAktif,
  listRekening,
} from "@/lib/repositories/rekening-repo";
import { TIPE_REKENING_OPTIONS, TipeRekening } from "@/types/finance";

export async function GET() {
  try {
    const [rekeningList, totalTitipanAktif] = await Promise.all([
      listRekening(),
      getTotalUangTitipanAktif(),
    ]);

    const totalSaldoEksisting = rekeningList.reduce(
      (sum, item) => sum + item.saldo_eksisting,
      0
    );
    const totalUangBersih = totalSaldoEksisting - totalTitipanAktif;

    return NextResponse.json({
      data: rekeningList,
      summary: {
        totalSaldoEksisting,
        totalTitipanAktif,
        totalUangBersih,
      },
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
        : "Gagal mengambil data rekening.";
    return NextResponse.json({ message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const nama_rekening = String(body?.nama_rekening ?? "").trim();
    const tipe = body?.tipe as TipeRekening;
    const saldo_eksisting = Number(body?.saldo_eksisting);

    if (!nama_rekening) {
      return NextResponse.json(
        { message: "Nama rekening wajib diisi." },
        { status: 400 }
      );
    }
    if (!TIPE_REKENING_OPTIONS.includes(tipe)) {
      return NextResponse.json(
        { message: "Tipe rekening tidak valid (pilih Bank, E-Wallet, atau Cash)." },
        { status: 400 }
      );
    }
    if (!Number.isFinite(saldo_eksisting) || saldo_eksisting < 0) {
      return NextResponse.json(
        { message: "Saldo eksisting harus berupa angka 0 atau lebih." },
        { status: 400 }
      );
    }

    const created = await createRekening({
      nama_rekening,
      tipe,
      saldo_eksisting,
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
      error instanceof Error ? error.message : "Gagal menambah rekening.";
    return NextResponse.json({ message }, { status: 500 });
  }
}

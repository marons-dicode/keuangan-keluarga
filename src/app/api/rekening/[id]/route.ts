import { NextResponse } from "next/server";
import { GoogleSheetsConfigError } from "@/lib/google-sheets";
import {
  deleteRekening,
  updateRekening,
} from "@/lib/repositories/rekening-repo";
import { TIPE_REKENING_OPTIONS, TipeRekening } from "@/types/finance";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await request.json();

    const patch: Partial<{
      nama_rekening: string;
      tipe: TipeRekening;
      saldo_eksisting: number;
    }> = {};

    if (body?.nama_rekening !== undefined) {
      const nama = String(body.nama_rekening).trim();
      if (!nama) {
        return NextResponse.json(
          { message: "Nama rekening tidak boleh kosong." },
          { status: 400 }
        );
      }
      patch.nama_rekening = nama;
    }

    if (body?.tipe !== undefined) {
      if (!TIPE_REKENING_OPTIONS.includes(body.tipe)) {
        return NextResponse.json(
          { message: "Tipe rekening tidak valid." },
          { status: 400 }
        );
      }
      patch.tipe = body.tipe;
    }

    if (body?.saldo_eksisting !== undefined) {
      const saldo = Number(body.saldo_eksisting);
      if (!Number.isFinite(saldo) || saldo < 0) {
        return NextResponse.json(
          { message: "Saldo harus berupa angka 0 atau lebih." },
          { status: 400 }
        );
      }
      patch.saldo_eksisting = saldo;
    }

    const updated = await updateRekening(id, patch);
    if (!updated) {
      return NextResponse.json(
        { message: "Rekening tidak ditemukan." },
        { status: 404 }
      );
    }

    return NextResponse.json({ data: updated });
  } catch (error) {
    if (error instanceof GoogleSheetsConfigError) {
      return NextResponse.json(
        { code: "CONFIG_MISSING", message: error.message },
        { status: 503 }
      );
    }
    const message =
      error instanceof Error ? error.message : "Gagal memperbarui rekening.";
    return NextResponse.json({ message }, { status: 500 });
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const deleted = await deleteRekening(id);
    if (!deleted) {
      return NextResponse.json(
        { message: "Rekening tidak ditemukan." },
        { status: 404 }
      );
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    if (error instanceof GoogleSheetsConfigError) {
      return NextResponse.json(
        { code: "CONFIG_MISSING", message: error.message },
        { status: 503 }
      );
    }
    const message =
      error instanceof Error ? error.message : "Gagal menghapus rekening.";
    return NextResponse.json({ message }, { status: 500 });
  }
}

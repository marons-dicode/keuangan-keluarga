import { NextResponse } from "next/server";
import { GoogleSheetsConfigError } from "@/lib/google-sheets";
import {
  deleteTransaksi,
  updateTransaksi,
} from "@/lib/repositories/transaksi-repo";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await request.json();

    const patch: Partial<{
      tanggal: string;
      nama_item: string;
      nominal: number;
      kategori: string;
      jenis_fr: string;
      rekening_id: string;
      catatan: string;
    }> = {};

    if (body?.tanggal !== undefined) {
      const tgl = String(body.tanggal).trim();
      if (!/^\d{4}-\d{2}-\d{2}$/.test(tgl)) {
        return NextResponse.json(
          { message: "Format tanggal tidak valid." },
          { status: 400 }
        );
      }
      patch.tanggal = tgl;
    }

    if (body?.nama_item !== undefined) {
      const nama = String(body.nama_item).trim();
      if (!nama) {
        return NextResponse.json(
          { message: "Nama item tidak boleh kosong." },
          { status: 400 }
        );
      }
      patch.nama_item = nama;
    }

    if (body?.nominal !== undefined) {
      const nominal = Number(body.nominal);
      if (!Number.isFinite(nominal) || nominal <= 0) {
        return NextResponse.json(
          { message: "Nominal harus lebih besar dari Rp 0." },
          { status: 400 }
        );
      }
      patch.nominal = nominal;
    }

    if (body?.kategori !== undefined) {
      patch.kategori = String(body.kategori).trim();
    }
    if (body?.jenis_fr !== undefined) {
      patch.jenis_fr = String(body.jenis_fr).trim();
    }
    if (body?.rekening_id !== undefined) {
      patch.rekening_id = String(body.rekening_id).trim();
    }
    if (body?.catatan !== undefined) {
      patch.catatan = String(body.catatan);
    }

    const updated = await updateTransaksi(id, patch);
    if (!updated) {
      return NextResponse.json(
        { message: "Transaksi tidak ditemukan." },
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
      error instanceof Error ? error.message : "Gagal memperbarui transaksi.";
    return NextResponse.json({ message }, { status: 500 });
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const deleted = await deleteTransaksi(id);
    if (!deleted) {
      return NextResponse.json(
        { message: "Transaksi tidak ditemukan." },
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
      error instanceof Error ? error.message : "Gagal menghapus transaksi.";
    return NextResponse.json({ message }, { status: 500 });
  }
}

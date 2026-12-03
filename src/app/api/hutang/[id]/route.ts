import { NextResponse } from "next/server";
import { GoogleSheetsConfigError } from "@/lib/google-sheets";
import { deleteHutang, updateHutang } from "@/lib/repositories/hutang-repo";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await request.json();

    const updated = await updateHutang(id, {
      pihak: body?.pihak,
      nominal_awal:
        body?.nominal_awal !== undefined
          ? Number(body.nominal_awal)
          : undefined,
      sisa_hutang:
        body?.sisa_hutang !== undefined ? Number(body.sisa_hutang) : undefined,
      cicilan_bulanan:
        body?.cicilan_bulanan !== undefined
          ? Number(body.cicilan_bulanan)
          : undefined,
      kategori_hutang: body?.kategori_hutang,
      jatuh_tempo: body?.jatuh_tempo,
      keterangan: body?.keterangan,
    });

    if (!updated) {
      return NextResponse.json(
        { message: "Data hutang tidak ditemukan." },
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
    return NextResponse.json(
      {
        message:
          error instanceof Error ? error.message : "Gagal memperbarui hutang.",
      },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const deleted = await deleteHutang(id);
    if (!deleted) {
      return NextResponse.json(
        { message: "Data hutang tidak ditemukan." },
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
    return NextResponse.json(
      {
        message:
          error instanceof Error ? error.message : "Gagal menghapus hutang.",
      },
      { status: 500 }
    );
  }
}

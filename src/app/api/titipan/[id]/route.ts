import { NextResponse } from "next/server";
import { GoogleSheetsConfigError } from "@/lib/google-sheets";
import { deleteTitipan, updateTitipan } from "@/lib/repositories/titipan-repo";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await request.json();

    const updated = await updateTitipan(id, {
      nama_penitip: body?.nama_penitip,
      nominal: body?.nominal !== undefined ? Number(body.nominal) : undefined,
      rekening_id: body?.rekening_id,
      keterangan: body?.keterangan,
      status: body?.status,
    });

    if (!updated) {
      return NextResponse.json(
        { message: "Data uang titipan tidak ditemukan." },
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
          error instanceof Error
            ? error.message
            : "Gagal memperbarui uang titipan.",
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
    const deleted = await deleteTitipan(id);
    if (!deleted) {
      return NextResponse.json(
        { message: "Data uang titipan tidak ditemukan." },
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
          error instanceof Error
            ? error.message
            : "Gagal menghapus uang titipan.",
      },
      { status: 500 }
    );
  }
}

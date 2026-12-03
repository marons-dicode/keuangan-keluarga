import { randomUUID } from "crypto";
import {
  appendSheetRow,
  deleteSheetRow,
  readSheetRows,
  updateSheetRow,
} from "@/lib/google-sheets";
import { initializeGoogleSheets } from "@/lib/init-sheets";
import { parseAngka } from "@/lib/format";
import { listRekening } from "@/lib/repositories/rekening-repo";
import { StatusTitipan, UangTitipan } from "@/types/finance";

function mapRowToTitipan(row: string[]): UangTitipan {
  const statusRaw = row[5] as StatusTitipan;
  const status: StatusTitipan =
    statusRaw === "Sudah Dikembalikan"
      ? "Sudah Dikembalikan"
      : "Sedang Dipegang";

  return {
    id: row[0] ?? "",
    nama_penitip: row[1] ?? "",
    nominal: parseAngka(row[2]),
    rekening_id: row[3] ?? "",
    keterangan: row[4] ?? "",
    status,
  };
}

export async function listTitipan(): Promise<UangTitipan[]> {
  await initializeGoogleSheets();
  const rows = await readSheetRows("Uang_Titipan");
  return rows.filter((row) => Boolean(row[0])).map(mapRowToTitipan);
}

export async function createTitipan(input: {
  nama_penitip: string;
  nominal: number;
  rekening_id: string;
  keterangan?: string;
  status?: StatusTitipan;
}): Promise<UangTitipan> {
  await initializeGoogleSheets();
  const rekeningList = await listRekening();
  if (!rekeningList.some((r) => r.id === input.rekening_id)) {
    throw new Error("Rekening penyimpanan tidak ditemukan.");
  }

  const item: UangTitipan = {
    id: randomUUID(),
    nama_penitip: input.nama_penitip.trim(),
    nominal: Math.round(input.nominal),
    rekening_id: input.rekening_id,
    keterangan: (input.keterangan ?? "").trim(),
    status: input.status ?? "Sedang Dipegang",
  };

  await appendSheetRow("Uang_Titipan", [
    item.id,
    item.nama_penitip,
    item.nominal,
    item.rekening_id,
    item.keterangan,
    item.status,
  ]);

  return item;
}

export async function updateTitipan(
  id: string,
  patch: Partial<{
    nama_penitip: string;
    nominal: number;
    rekening_id: string;
    keterangan: string;
    status: StatusTitipan;
  }>
): Promise<UangTitipan | null> {
  await initializeGoogleSheets();
  const rows = await readSheetRows("Uang_Titipan");
  const idx = rows.findIndex((row) => row[0] === id);
  if (idx === -1) return null;

  const existing = mapRowToTitipan(rows[idx]);
  if (patch.rekening_id) {
    const rekeningList = await listRekening();
    if (!rekeningList.some((r) => r.id === patch.rekening_id)) {
      throw new Error("Rekening penyimpanan tidak ditemukan.");
    }
  }

  const updated: UangTitipan = {
    ...existing,
    nama_penitip:
      patch.nama_penitip !== undefined
        ? patch.nama_penitip.trim()
        : existing.nama_penitip,
    nominal:
      patch.nominal !== undefined ? Math.round(patch.nominal) : existing.nominal,
    rekening_id: patch.rekening_id ?? existing.rekening_id,
    keterangan:
      patch.keterangan !== undefined
        ? patch.keterangan.trim()
        : existing.keterangan,
    status: patch.status ?? existing.status,
  };

  await updateSheetRow("Uang_Titipan", idx + 2, [
    updated.id,
    updated.nama_penitip,
    updated.nominal,
    updated.rekening_id,
    updated.keterangan,
    updated.status,
  ]);

  return updated;
}

export async function deleteTitipan(id: string): Promise<boolean> {
  await initializeGoogleSheets();
  const rows = await readSheetRows("Uang_Titipan");
  const idx = rows.findIndex((row) => row[0] === id);
  if (idx === -1) return false;

  await deleteSheetRow("Uang_Titipan", idx + 2);
  return true;
}

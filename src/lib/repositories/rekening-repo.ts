import { randomUUID } from "crypto";
import {
  appendSheetRow,
  deleteSheetRow,
  readSheetRows,
  updateSheetRow,
} from "@/lib/google-sheets";
import { initializeGoogleSheets } from "@/lib/init-sheets";
import { parseAngka } from "@/lib/format";
import { Rekening, TipeRekening } from "@/types/finance";

function mapRowToRekening(row: string[]): Rekening {
  const tipeRaw = row[2] as TipeRekening;
  const tipe: TipeRekening =
    tipeRaw === "Bank" || tipeRaw === "E-Wallet" || tipeRaw === "Cash"
      ? tipeRaw
      : "Bank";

  return {
    id: row[0] ?? "",
    nama_rekening: row[1] ?? "",
    tipe,
    saldo_eksisting: parseAngka(row[3]),
    updated_at: row[4] ?? new Date().toISOString(),
  };
}

export async function listRekening(): Promise<Rekening[]> {
  await initializeGoogleSheets();
  const rows = await readSheetRows("Rekening");
  return rows
    .filter((row) => Boolean(row[0]))
    .map(mapRowToRekening);
}

export async function getTotalUangTitipanAktif(): Promise<number> {
  await initializeGoogleSheets();
  const rows = await readSheetRows("Uang_Titipan");
  return rows
    .filter((row) => Boolean(row[0]) && row[5] === "Sedang Dipegang")
    .reduce((sum, row) => sum + parseAngka(row[2]), 0);
}

export async function createRekening(input: {
  nama_rekening: string;
  tipe: TipeRekening;
  saldo_eksisting: number;
}): Promise<Rekening> {
  await initializeGoogleSheets();
  const now = new Date().toISOString();
  const item: Rekening = {
    id: randomUUID(),
    nama_rekening: input.nama_rekening.trim(),
    tipe: input.tipe,
    saldo_eksisting: Math.round(input.saldo_eksisting),
    updated_at: now,
  };

  await appendSheetRow("Rekening", [
    item.id,
    item.nama_rekening,
    item.tipe,
    item.saldo_eksisting,
    item.updated_at,
  ]);

  return item;
}

export async function updateRekening(
  id: string,
  patch: Partial<{
    nama_rekening: string;
    tipe: TipeRekening;
    saldo_eksisting: number;
  }>
): Promise<Rekening | null> {
  await initializeGoogleSheets();
  const rows = await readSheetRows("Rekening");
  const idx = rows.findIndex((row) => row[0] === id);
  if (idx === -1) return null;

  const existing = mapRowToRekening(rows[idx]);
  const updated: Rekening = {
    ...existing,
    nama_rekening:
      patch.nama_rekening !== undefined
        ? patch.nama_rekening.trim()
        : existing.nama_rekening,
    tipe: patch.tipe !== undefined ? patch.tipe : existing.tipe,
    saldo_eksisting:
      patch.saldo_eksisting !== undefined
        ? Math.round(patch.saldo_eksisting)
        : existing.saldo_eksisting,
    updated_at: new Date().toISOString(),
  };

  // Row index in sheet is idx + 2 (1-based, plus header row)
  await updateSheetRow("Rekening", idx + 2, [
    updated.id,
    updated.nama_rekening,
    updated.tipe,
    updated.saldo_eksisting,
    updated.updated_at,
  ]);

  return updated;
}

export async function adjustSaldoRekening(
  id: string,
  delta: number
): Promise<Rekening | null> {
  await initializeGoogleSheets();
  const rows = await readSheetRows("Rekening");
  const idx = rows.findIndex((row) => row[0] === id);
  if (idx === -1) return null;

  const existing = mapRowToRekening(rows[idx]);
  const updatedSaldo = Math.round(existing.saldo_eksisting + delta);
  const now = new Date().toISOString();

  await updateSheetRow("Rekening", idx + 2, [
    existing.id,
    existing.nama_rekening,
    existing.tipe,
    updatedSaldo,
    now,
  ]);

  return {
    ...existing,
    saldo_eksisting: updatedSaldo,
    updated_at: now,
  };
}

export async function deleteRekening(id: string): Promise<boolean> {
  await initializeGoogleSheets();
  const rows = await readSheetRows("Rekening");
  const idx = rows.findIndex((row) => row[0] === id);
  if (idx === -1) return false;

  await deleteSheetRow("Rekening", idx + 2);
  return true;
}

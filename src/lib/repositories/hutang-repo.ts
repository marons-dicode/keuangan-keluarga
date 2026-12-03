import { randomUUID } from "crypto";
import {
  appendSheetRow,
  deleteSheetRow,
  readSheetRows,
  updateSheetRow,
} from "@/lib/google-sheets";
import { initializeGoogleSheets } from "@/lib/init-sheets";
import { parseAngka } from "@/lib/format";
import { createTransaksi } from "@/lib/repositories/transaksi-repo";
import { Hutang, KategoriHutang } from "@/types/finance";

function mapRowToHutang(row: string[]): Hutang {
  const katRaw = row[5] as KategoriHutang;
  const kategori_hutang: KategoriHutang =
    katRaw === "Hutang Produktif" ? "Hutang Produktif" : "Hutang Konsumtif";

  return {
    id: row[0] ?? "",
    pihak: row[1] ?? "",
    nominal_awal: parseAngka(row[2]),
    sisa_hutang: parseAngka(row[3]),
    cicilan_bulanan: parseAngka(row[4]),
    kategori_hutang,
    jatuh_tempo: row[6] ?? "",
    keterangan: row[7] ?? "",
  };
}

export async function listHutang(): Promise<Hutang[]> {
  await initializeGoogleSheets();
  const rows = await readSheetRows("Hutang");
  return rows.filter((row) => Boolean(row[0])).map(mapRowToHutang);
}

export async function createHutang(input: {
  pihak: string;
  nominal_awal: number;
  sisa_hutang?: number;
  cicilan_bulanan: number;
  kategori_hutang: KategoriHutang;
  jatuh_tempo: string;
  keterangan?: string;
}): Promise<Hutang> {
  await initializeGoogleSheets();
  const nominalAwal = Math.round(input.nominal_awal);
  const sisa =
    input.sisa_hutang !== undefined
      ? Math.round(input.sisa_hutang)
      : nominalAwal;

  const item: Hutang = {
    id: randomUUID(),
    pihak: input.pihak.trim(),
    nominal_awal: nominalAwal,
    sisa_hutang: Math.max(0, sisa),
    cicilan_bulanan: Math.round(input.cicilan_bulanan),
    kategori_hutang: input.kategori_hutang,
    jatuh_tempo: input.jatuh_tempo.trim(),
    keterangan: (input.keterangan ?? "").trim(),
  };

  await appendSheetRow("Hutang", [
    item.id,
    item.pihak,
    item.nominal_awal,
    item.sisa_hutang,
    item.cicilan_bulanan,
    item.kategori_hutang,
    item.jatuh_tempo,
    item.keterangan,
  ]);

  return item;
}

export async function updateHutang(
  id: string,
  patch: Partial<{
    pihak: string;
    nominal_awal: number;
    sisa_hutang: number;
    cicilan_bulanan: number;
    kategori_hutang: KategoriHutang;
    jatuh_tempo: string;
    keterangan: string;
  }>
): Promise<Hutang | null> {
  await initializeGoogleSheets();
  const rows = await readSheetRows("Hutang");
  const idx = rows.findIndex((row) => row[0] === id);
  if (idx === -1) return null;

  const existing = mapRowToHutang(rows[idx]);
  const updated: Hutang = {
    ...existing,
    pihak: patch.pihak !== undefined ? patch.pihak.trim() : existing.pihak,
    nominal_awal:
      patch.nominal_awal !== undefined
        ? Math.round(patch.nominal_awal)
        : existing.nominal_awal,
    sisa_hutang:
      patch.sisa_hutang !== undefined
        ? Math.max(0, Math.round(patch.sisa_hutang))
        : existing.sisa_hutang,
    cicilan_bulanan:
      patch.cicilan_bulanan !== undefined
        ? Math.round(patch.cicilan_bulanan)
        : existing.cicilan_bulanan,
    kategori_hutang: patch.kategori_hutang ?? existing.kategori_hutang,
    jatuh_tempo:
      patch.jatuh_tempo !== undefined
        ? patch.jatuh_tempo.trim()
        : existing.jatuh_tempo,
    keterangan:
      patch.keterangan !== undefined
        ? patch.keterangan.trim()
        : existing.keterangan,
  };

  await updateSheetRow("Hutang", idx + 2, [
    updated.id,
    updated.pihak,
    updated.nominal_awal,
    updated.sisa_hutang,
    updated.cicilan_bulanan,
    updated.kategori_hutang,
    updated.jatuh_tempo,
    updated.keterangan,
  ]);

  return updated;
}

export async function bayarCicilanHutang(input: {
  hutang_id: string;
  rekening_id: string;
  nominal_bayar: number;
  tanggal: string;
  catatan?: string;
}): Promise<Hutang> {
  await initializeGoogleSheets();
  const rows = await readSheetRows("Hutang");
  const idx = rows.findIndex((row) => row[0] === input.hutang_id);
  if (idx === -1) {
    throw new Error("Data hutang tidak ditemukan.");
  }

  const existing = mapRowToHutang(rows[idx]);
  const bayar = Math.round(input.nominal_bayar);
  if (bayar <= 0) {
    throw new Error("Nominal pembayaran harus lebih besar dari Rp 0.");
  }

  const sisaBaru = Math.max(0, existing.sisa_hutang - bayar);

  // Catat sebagai transaksi pengeluaran Cicilan (otomatis memotong saldo rekening)
  await createTransaksi({
    tanggal: input.tanggal,
    tipe_transaksi: "Pengeluaran",
    nama_item: `Cicilan Hutang - ${existing.pihak}`,
    nominal: bayar,
    kategori: "Cicilan",
    jenis_fr: "Passive Spending",
    rekening_id: input.rekening_id,
    catatan: input.catatan?.trim() || `Pembayaran cicilan (${existing.kategori_hutang})`,
  });

  const updated: Hutang = {
    ...existing,
    sisa_hutang: sisaBaru,
  };

  await updateSheetRow("Hutang", idx + 2, [
    updated.id,
    updated.pihak,
    updated.nominal_awal,
    updated.sisa_hutang,
    updated.cicilan_bulanan,
    updated.kategori_hutang,
    updated.jatuh_tempo,
    updated.keterangan,
  ]);

  return updated;
}

export async function deleteHutang(id: string): Promise<boolean> {
  await initializeGoogleSheets();
  const rows = await readSheetRows("Hutang");
  const idx = rows.findIndex((row) => row[0] === id);
  if (idx === -1) return false;

  await deleteSheetRow("Hutang", idx + 2);
  return true;
}

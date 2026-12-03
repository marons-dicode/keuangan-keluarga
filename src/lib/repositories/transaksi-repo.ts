import { randomUUID } from "crypto";
import {
  appendSheetRow,
  deleteSheetRow,
  readSheetRows,
  updateSheetRow,
} from "@/lib/google-sheets";
import { initializeGoogleSheets } from "@/lib/init-sheets";
import { parseAngka } from "@/lib/format";
import {
  adjustSaldoRekening,
  listRekening,
} from "@/lib/repositories/rekening-repo";
import {
  KategoriPendapatan,
  klasifikasiIncomeFR,
  TipeTransaksi,
  Transaksi,
} from "@/types/finance";

function mapRowToTransaksi(row: string[]): Transaksi {
  const tipeRaw = row[2] as TipeTransaksi;
  const tipe_transaksi: TipeTransaksi =
    tipeRaw === "Pemasukan" ? "Pemasukan" : "Pengeluaran";

  return {
    id: row[0] ?? "",
    tanggal: row[1] ?? "",
    tipe_transaksi,
    nama_item: row[3] ?? "",
    nominal: parseAngka(row[4]),
    kategori: row[5] ?? "Lainnya",
    jenis_fr: row[6] ?? "",
    rekening_id: row[7] ?? "",
    catatan: row[8] ?? "",
  };
}

function signedAmount(tipe: TipeTransaksi, nominal: number): number {
  return tipe === "Pemasukan" ? Math.round(nominal) : -Math.round(nominal);
}

export async function listTransaksi(filter?: {
  tipe?: TipeTransaksi;
  bulan?: number;
  tahun?: number;
}): Promise<Transaksi[]> {
  await initializeGoogleSheets();
  const rows = await readSheetRows("Transaksi");
  let list = rows.filter((row) => Boolean(row[0])).map(mapRowToTransaksi);

  if (filter?.tipe) {
    list = list.filter((t) => t.tipe_transaksi === filter.tipe);
  }

  if (filter?.bulan && filter?.tahun) {
    const prefix = `${filter.tahun}-${String(filter.bulan).padStart(2, "0")}`;
    list = list.filter((t) => t.tanggal.startsWith(prefix));
  } else if (filter?.tahun) {
    const prefix = `${filter.tahun}-`;
    list = list.filter((t) => t.tanggal.startsWith(prefix));
  }

  // Sort descending by tanggal (newest first)
  list.sort((a, b) => b.tanggal.localeCompare(a.tanggal));
  return list;
}

export async function createTransaksi(input: {
  tanggal: string;
  tipe_transaksi: TipeTransaksi;
  nama_item: string;
  nominal: number;
  kategori: string;
  jenis_fr?: string;
  rekening_id: string;
  catatan?: string;
}): Promise<Transaksi> {
  await initializeGoogleSheets();

  const rekeningList = await listRekening();
  const targetRekening = rekeningList.find((r) => r.id === input.rekening_id);
  if (!targetRekening) {
    throw new Error("Rekening yang dipilih tidak ditemukan.");
  }

  const jenis_fr =
    input.tipe_transaksi === "Pemasukan"
      ? klasifikasiIncomeFR(input.kategori as KategoriPendapatan)
      : (input.jenis_fr ?? "Konsumtif Langsung Habis");

  const item: Transaksi = {
    id: randomUUID(),
    tanggal: input.tanggal,
    tipe_transaksi: input.tipe_transaksi,
    nama_item: input.nama_item.trim(),
    nominal: Math.round(input.nominal),
    kategori: input.kategori,
    jenis_fr,
    rekening_id: input.rekening_id,
    catatan: (input.catatan ?? "").trim(),
  };

  await appendSheetRow("Transaksi", [
    item.id,
    item.tanggal,
    item.tipe_transaksi,
    item.nama_item,
    item.nominal,
    item.kategori,
    item.jenis_fr,
    item.rekening_id,
    item.catatan,
  ]);

  await adjustSaldoRekening(
    item.rekening_id,
    signedAmount(item.tipe_transaksi, item.nominal)
  );

  return item;
}

export async function updateTransaksi(
  id: string,
  patch: Partial<{
    tanggal: string;
    nama_item: string;
    nominal: number;
    kategori: string;
    jenis_fr: string;
    rekening_id: string;
    catatan: string;
  }>
): Promise<Transaksi | null> {
  await initializeGoogleSheets();
  const rows = await readSheetRows("Transaksi");
  const idx = rows.findIndex((row) => row[0] === id);
  if (idx === -1) return null;

  const existing = mapRowToTransaksi(rows[idx]);
  const nextRekeningId = patch.rekening_id ?? existing.rekening_id;

  const rekeningList = await listRekening();
  if (!rekeningList.some((r) => r.id === nextRekeningId)) {
    throw new Error("Rekening yang dipilih tidak ditemukan.");
  }

  const nextKategori = patch.kategori ?? existing.kategori;
  const nextJenisFr =
    existing.tipe_transaksi === "Pemasukan"
      ? klasifikasiIncomeFR(nextKategori as KategoriPendapatan)
      : (patch.jenis_fr ?? existing.jenis_fr);

  const updated: Transaksi = {
    ...existing,
    tanggal: patch.tanggal ?? existing.tanggal,
    nama_item:
      patch.nama_item !== undefined
        ? patch.nama_item.trim()
        : existing.nama_item,
    nominal:
      patch.nominal !== undefined ? Math.round(patch.nominal) : existing.nominal,
    kategori: nextKategori,
    jenis_fr: nextJenisFr,
    rekening_id: nextRekeningId,
    catatan:
      patch.catatan !== undefined ? patch.catatan.trim() : existing.catatan,
  };

  await updateSheetRow("Transaksi", idx + 2, [
    updated.id,
    updated.tanggal,
    updated.tipe_transaksi,
    updated.nama_item,
    updated.nominal,
    updated.kategori,
    updated.jenis_fr,
    updated.rekening_id,
    updated.catatan,
  ]);

  const oldDelta = signedAmount(existing.tipe_transaksi, existing.nominal);
  const newDelta = signedAmount(updated.tipe_transaksi, updated.nominal);

  if (existing.rekening_id === updated.rekening_id) {
    const netDelta = newDelta - oldDelta;
    if (netDelta !== 0) {
      await adjustSaldoRekening(updated.rekening_id, netDelta);
    }
  } else {
    await adjustSaldoRekening(existing.rekening_id, -oldDelta);
    await adjustSaldoRekening(updated.rekening_id, newDelta);
  }

  return updated;
}

export async function deleteTransaksi(id: string): Promise<boolean> {
  await initializeGoogleSheets();
  const rows = await readSheetRows("Transaksi");
  const idx = rows.findIndex((row) => row[0] === id);
  if (idx === -1) return false;

  const existing = mapRowToTransaksi(rows[idx]);
  await deleteSheetRow("Transaksi", idx + 2);

  const oldDelta = signedAmount(existing.tipe_transaksi, existing.nominal);
  await adjustSaldoRekening(existing.rekening_id, -oldDelta);

  return true;
}

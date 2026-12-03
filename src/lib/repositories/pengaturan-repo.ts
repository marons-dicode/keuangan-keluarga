import { readSheetRows, updateSheetRow } from "@/lib/google-sheets";
import { initializeGoogleSheets } from "@/lib/init-sheets";
import { parseAngka } from "@/lib/format";
import { Pengaturan } from "@/types/finance";

export const DEFAULT_PENGATURAN: Pengaturan = {
  persen_investasi_aman: 10,
  persen_cadangan_hutang: 20,
  persen_biaya_hidup: 70,
  target_bulan_cadangan: 6,
};

export async function getPengaturan(): Promise<Pengaturan> {
  await initializeGoogleSheets();
  const rows = await readSheetRows("Pengaturan");
  const first = rows[0];
  if (!first) return DEFAULT_PENGATURAN;

  const aman = parseAngka(first[0]) || DEFAULT_PENGATURAN.persen_investasi_aman;
  const cadangan =
    parseAngka(first[1]) || DEFAULT_PENGATURAN.persen_cadangan_hutang;
  const hidup = parseAngka(first[2]) || DEFAULT_PENGATURAN.persen_biaya_hidup;
  const targetBulan =
    parseAngka(first[3]) || DEFAULT_PENGATURAN.target_bulan_cadangan;

  return {
    persen_investasi_aman: aman,
    persen_cadangan_hutang: cadangan,
    persen_biaya_hidup: hidup,
    target_bulan_cadangan: targetBulan,
  };
}

export async function updatePengaturan(
  input: Pengaturan
): Promise<Pengaturan> {
  await initializeGoogleSheets();
  const totalPersen =
    input.persen_investasi_aman +
    input.persen_cadangan_hutang +
    input.persen_biaya_hidup;

  if (totalPersen !== 100) {
    throw new Error(
      `Total persentase alokasi harus tepat 100% (saat ini ${totalPersen}%).`
    );
  }
  if (input.target_bulan_cadangan < 1) {
    throw new Error("Target dana cadangan minimal 1 bulan.");
  }

  await updateSheetRow("Pengaturan", 2, [
    input.persen_investasi_aman,
    input.persen_cadangan_hutang,
    input.persen_biaya_hidup,
    input.target_bulan_cadangan,
  ]);

  return input;
}

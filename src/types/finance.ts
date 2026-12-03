export type TipeRekening = "Bank" | "E-Wallet" | "Cash";

export interface Rekening {
  id: string;
  nama_rekening: string;
  tipe: TipeRekening;
  saldo_eksisting: number;
  updated_at: string;
}

export type TipeTransaksi = "Pemasukan" | "Pengeluaran";

export type KategoriPengeluaran =
  | "Makanan & Minuman"
  | "Rumah Tangga"
  | "Transportasi"
  | "Subscription/Langganan"
  | "Olahraga & Kesehatan"
  | "Pendidikan/Buku/Seminar"
  | "Sedekah/Amal"
  | "Hiburan/Healing"
  | "Cicilan"
  | "Lainnya";

export type JenisSpendingFR =
  | "Konsumtif Langsung Habis"
  | "Passive Spending"
  | "Produktif"
  | "Tampak Konsumtif tapi Produktif";

export type KategoriPendapatan =
  | "Gaji"
  | "Bonus"
  | "Keuntungan Bisnis"
  | "Dividen/Bunga"
  | "Sewa Properti"
  | "Lainnya";

export type JenisIncomeFR =
  | "Active Income"
  | "Passive Income"
  | "Portfolio Income";

export interface Transaksi {
  id: string;
  tanggal: string;
  tipe_transaksi: TipeTransaksi;
  nama_item: string;
  nominal: number;
  kategori: string;
  jenis_fr: string;
  rekening_id: string;
  catatan: string;
}

export type KategoriHutang = "Hutang Produktif" | "Hutang Konsumtif";

export interface Hutang {
  id: string;
  pihak: string;
  nominal_awal: number;
  sisa_hutang: number;
  cicilan_bulanan: number;
  kategori_hutang: KategoriHutang;
  jatuh_tempo: string;
  keterangan: string;
}

export type StatusTitipan = "Sedang Dipegang" | "Sudah Dikembalikan";

export interface UangTitipan {
  id: string;
  nama_penitip: string;
  nominal: number;
  rekening_id: string;
  keterangan: string;
  status: StatusTitipan;
}

export interface Pengaturan {
  persen_investasi_aman: number;
  persen_cadangan_hutang: number;
  persen_biaya_hidup: number;
  target_bulan_cadangan: number;
}

export const TIPE_REKENING_OPTIONS: TipeRekening[] = [
  "Bank",
  "E-Wallet",
  "Cash",
];

export const KATEGORI_PENGELUARAN_OPTIONS: KategoriPengeluaran[] = [
  "Makanan & Minuman",
  "Rumah Tangga",
  "Transportasi",
  "Subscription/Langganan",
  "Olahraga & Kesehatan",
  "Pendidikan/Buku/Seminar",
  "Sedekah/Amal",
  "Hiburan/Healing",
  "Cicilan",
  "Lainnya",
];

export const JENIS_SPENDING_FR_OPTIONS: JenisSpendingFR[] = [
  "Konsumtif Langsung Habis",
  "Passive Spending",
  "Produktif",
  "Tampak Konsumtif tapi Produktif",
];

export const KATEGORI_PENDAPATAN_OPTIONS: KategoriPendapatan[] = [
  "Gaji",
  "Bonus",
  "Keuntungan Bisnis",
  "Dividen/Bunga",
  "Sewa Properti",
  "Lainnya",
];

export function klasifikasiIncomeFR(kategori: KategoriPendapatan): JenisIncomeFR {
  switch (kategori) {
    case "Gaji":
    case "Bonus":
    case "Lainnya":
      return "Active Income";
    case "Keuntungan Bisnis":
    case "Sewa Properti":
      return "Passive Income";
    case "Dividen/Bunga":
      return "Portfolio Income";
  }
}

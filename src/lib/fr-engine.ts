import {
  Hutang,
  Pengaturan,
  Rekening,
  Transaksi,
  UangTitipan,
} from "@/types/finance";

const NAMA_BULAN_SINGKAT = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "Mei",
  "Jun",
  "Jul",
  "Agu",
  "Sep",
  "Okt",
  "Nov",
  "Des",
];

export interface DashboardMetrics {
  bulan: number;
  tahun: number;
  pengaturan: Pengaturan;
  totalSaldoEksisting: number;
  totalTitipanAktif: number;
  totalUangBersih: number;
  totalSisaHutang: number;
  totalPendapatan: number;
  totalPassiveIncome: number;
  totalActiveIncome: number;
  totalPortfolioIncome: number;
  totalPengeluaran: number;
  totalPassiveSpending: number;
  totalHemat: number;
  batasPengeluaranIdeal: number;
  angkaOffside: number;
  statusOffside: "OFFSIDE" | "AMAN";
  rasioPassiveIncome: number;
  rataRataPengeluaranBulanan: number;
  bulanDanaCadangan: number;
  targetInvestasiAman: number;
  targetCadanganHutang: number;
  pengeluaranPerKategori: { name: string; value: number }[];
  pengeluaranPerJenisFR: { name: string; value: number }[];
  trenBulanan: {
    bulanLabel: string;
    pendapatan: number;
    pengeluaran: number;
  }[];
}

export function hitungDashboardFR(params: {
  bulan: number;
  tahun: number;
  rekening: Rekening[];
  transaksi: Transaksi[];
  titipan: UangTitipan[];
  hutang: Hutang[];
  pengaturan: Pengaturan;
}): DashboardMetrics {
  const { bulan, tahun, rekening, transaksi, titipan, hutang, pengaturan } =
    params;

  const prefixBulanIni = `${tahun}-${String(bulan).padStart(2, "0")}`;

  const totalSaldoEksisting = rekening.reduce(
    (sum, r) => sum + r.saldo_eksisting,
    0
  );
  const totalTitipanAktif = titipan
    .filter((t) => t.status === "Sedang Dipegang")
    .reduce((sum, t) => sum + t.nominal, 0);
  const totalUangBersih = totalSaldoEksisting - totalTitipanAktif;
  const totalSisaHutang = hutang.reduce((sum, h) => sum + h.sisa_hutang, 0);

  const transaksiBulanIni = transaksi.filter((t) =>
    t.tanggal.startsWith(prefixBulanIni)
  );

  let totalPendapatan = 0;
  let totalPassiveIncome = 0;
  let totalActiveIncome = 0;
  let totalPortfolioIncome = 0;

  let totalPengeluaran = 0;
  let totalPassiveSpending = 0;

  const kategoriMap = new Map<string, number>();
  const jenisFrMap = new Map<string, number>();

  for (const t of transaksiBulanIni) {
    if (t.tipe_transaksi === "Pemasukan") {
      totalPendapatan += t.nominal;
      if (t.jenis_fr === "Passive Income") totalPassiveIncome += t.nominal;
      else if (t.jenis_fr === "Portfolio Income")
        totalPortfolioIncome += t.nominal;
      else totalActiveIncome += t.nominal;
    } else {
      totalPengeluaran += t.nominal;
      if (t.jenis_fr === "Passive Spending") {
        totalPassiveSpending += t.nominal;
      }
      kategoriMap.set(
        t.kategori,
        (kategoriMap.get(t.kategori) ?? 0) + t.nominal
      );
      const jenisLabel = t.jenis_fr || "Konsumtif Langsung Habis";
      jenisFrMap.set(jenisLabel, (jenisFrMap.get(jenisLabel) ?? 0) + t.nominal);
    }
  }

  const totalHemat = totalPendapatan - totalPengeluaran;
  const batasPengeluaranIdeal = Math.round(
    (pengaturan.persen_biaya_hidup / 100) * totalPendapatan
  );
  const angkaOffside = totalPengeluaran - batasPengeluaranIdeal;
  const statusOffside: "OFFSIDE" | "AMAN" = angkaOffside > 0 ? "OFFSIDE" : "AMAN";

  const rasioPassiveIncome =
    totalPengeluaran > 0 ? (totalPassiveIncome / totalPengeluaran) * 100 : 0;

  // Hitung rata-rata pengeluaran bulanan dari bulan-bulan yang memiliki pengeluaran
  const pengeluaranPerBulanMap = new Map<string, number>();
  for (const t of transaksi) {
    if (t.tipe_transaksi === "Pengeluaran" && t.tanggal.length >= 7) {
      const ym = t.tanggal.slice(0, 7);
      pengeluaranPerBulanMap.set(
        ym,
        (pengeluaranPerBulanMap.get(ym) ?? 0) + t.nominal
      );
    }
  }
  const jumlahBulanAktif = pengeluaranPerBulanMap.size;
  const totalSemuaPengeluaran = Array.from(
    pengeluaranPerBulanMap.values()
  ).reduce((a, b) => a + b, 0);

  const rataRataPengeluaranBulanan =
    jumlahBulanAktif > 0
      ? Math.round(totalSemuaPengeluaran / jumlahBulanAktif)
      : totalPengeluaran;

  const bulanDanaCadangan =
    rataRataPengeluaranBulanan > 0
      ? Math.max(0, totalUangBersih / rataRataPengeluaranBulanan)
      : 0;

  const targetInvestasiAman = Math.round(
    (pengaturan.persen_investasi_aman / 100) * totalPendapatan
  );
  const targetCadanganHutang = Math.round(
    (pengaturan.persen_cadangan_hutang / 100) * totalPendapatan
  );

  const pengeluaranPerKategori = Array.from(kategoriMap.entries())
    .map(([name, value]) => ({ name, value }))
    .sort((a, b) => b.value - a.value);

  const pengeluaranPerJenisFR = Array.from(jenisFrMap.entries())
    .map(([name, value]) => ({ name, value }))
    .sort((a, b) => b.value - a.value);

  // Tren 12 bulan untuk tahun terpilih
  const trenBulanan = NAMA_BULAN_SINGKAT.map((label, idx) => {
    const ym = `${tahun}-${String(idx + 1).padStart(2, "0")}`;
    let pendapatan = 0;
    let pengeluaran = 0;
    for (const t of transaksi) {
      if (t.tanggal.startsWith(ym)) {
        if (t.tipe_transaksi === "Pemasukan") pendapatan += t.nominal;
        else pengeluaran += t.nominal;
      }
    }
    return {
      bulanLabel: label,
      pendapatan,
      pengeluaran,
    };
  });

  return {
    bulan,
    tahun,
    pengaturan,
    totalSaldoEksisting,
    totalTitipanAktif,
    totalUangBersih,
    totalSisaHutang,
    totalPendapatan,
    totalPassiveIncome,
    totalActiveIncome,
    totalPortfolioIncome,
    totalPengeluaran,
    totalPassiveSpending,
    totalHemat,
    batasPengeluaranIdeal,
    angkaOffside,
    statusOffside,
    rasioPassiveIncome,
    rataRataPengeluaranBulanan,
    bulanDanaCadangan,
    targetInvestasiAman,
    targetCadanganHutang,
    pengeluaranPerKategori,
    pengeluaranPerJenisFR,
    trenBulanan,
  };
}

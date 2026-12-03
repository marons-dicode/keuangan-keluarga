"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip as RechartsTooltip,
  Legend,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
} from "recharts";
import {
  TrendingUp,
  TrendingDown,
  ShieldCheck,
  AlertTriangle,
  Wallet,
  PiggyBank,
  Repeat,
  Coins,
  ArrowRight,
  CheckCircle2,
} from "lucide-react";
import { formatRupiah } from "@/lib/format";
import type { DashboardMetrics } from "@/lib/fr-engine";

const NAMA_BULAN = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
];

const PIE_COLORS = [
  "#059669",
  "#0284c7",
  "#d97706",
  "#7c3aed",
  "#e11d48",
  "#0d9488",
  "#4f46e5",
  "#db2777",
  "#65a30d",
  "#64748b",
];

export function DashboardClient() {
  const [bulan, setBulan] = useState<number | null>(null);
  const [tahun, setTahun] = useState<number | null>(null);
  const [data, setData] = useState<DashboardMetrics | null>(null);
  const [loading, setLoading] = useState(true);
  const [configMissing, setConfigMissing] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const query =
          bulan !== null && tahun !== null
            ? `?bulan=${bulan}&tahun=${tahun}`
            : "";
        const res = await fetch(`/api/dashboard${query}`, {
          cache: "no-store",
        });
        const json = await res.json();
        if (!active) return;
        if (!res.ok) {
          if (json?.code === "CONFIG_MISSING") {
            setConfigMissing(json.message);
          } else {
            setErrorMsg(json?.message ?? "Gagal memuat dashboard.");
          }
          return;
        }
        setConfigMissing(null);
        setErrorMsg(null);
        setData(json.data);
        if (bulan === null && json.data?.bulan) setBulan(json.data.bulan);
        if (tahun === null && json.data?.tahun) setTahun(json.data.tahun);
      } catch {
        if (active) setErrorMsg("Tidak dapat terhubung ke server.");
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [bulan, tahun]);

  const activeBulan = bulan ?? data?.bulan ?? 12;
  const activeTahun = tahun ?? data?.tahun ?? 2026;

  return (
    <div className="space-y-6">
      {/* Header + Filter Bulan & Tahun */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Dashboard Financial Revolution
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Ringkasan kesehatan keuangan keluarga berbasis prinsip Tung Desem
            Waringin.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <select
            value={activeBulan}
            onChange={(e) => {
              setLoading(true);
              setBulan(Number(e.target.value));
            }}
            className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 shadow-xs"
          >
            {NAMA_BULAN.map((nama, idx) => (
              <option key={nama} value={idx + 1}>
                {nama}
              </option>
            ))}
          </select>
          <select
            value={activeTahun}
            onChange={(e) => {
              setLoading(true);
              setTahun(Number(e.target.value));
            }}
            className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 shadow-xs"
          >
            {[activeTahun - 1, activeTahun, activeTahun + 1].map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Config Missing Alert */}
      {configMissing && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900">
          <p className="font-semibold">
            Koneksi Google Sheets Belum Dikonfigurasi
          </p>
          <p className="mt-1">{configMissing}</p>
          <Link
            href="/dompet"
            className="mt-3 inline-flex items-center gap-1.5 font-semibold text-amber-800 underline"
          >
            Lihat panduan setup di Dompet &amp; Rekening
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      )}

      {errorMsg && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          {errorMsg}
        </div>
      )}

      {loading && !data ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((n) => (
            <div
              key={n}
              className="h-32 animate-pulse rounded-2xl border border-slate-200 bg-white"
            />
          ))}
        </div>
      ) : (
        data && (
          <>
            {/* Peringatan Passive Spending */}
            {data.totalPassiveSpending > 0 && (
              <div className="flex flex-col gap-2 rounded-2xl border border-amber-200 bg-amber-50/80 p-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-start gap-3">
                  <Repeat className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
                  <div>
                    <p className="text-sm font-bold text-amber-900">
                      Peringatan Passive Spending Bulan Ini:{" "}
                      {formatRupiah(data.totalPassiveSpending)}
                    </p>
                    <p className="text-xs text-amber-800">
                      {data.totalPengeluaran > 0
                        ? `Mencakup ${Math.round(
                            (data.totalPassiveSpending /
                              data.totalPengeluaran) *
                              100
                          )}% dari total pengeluaran bulan ini. Evaluasi cicilan & langganan rutin agar tetap terkontrol.`
                        : "Evaluasi cicilan dan langganan rutin agar arus kas keluarga tetap sehat."}
                    </p>
                  </div>
                </div>
                <Link
                  href="/pengeluaran"
                  className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-700"
                >
                  Tinjau Pengeluaran
                </Link>
              </div>
            )}

            {/* Top Summary Cards */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-5 shadow-xs">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-emerald-800">
                    Uang Bersih Keluarga
                  </span>
                  <Wallet className="h-4 w-4 text-emerald-600" />
                </div>
                <p className="mt-2 text-2xl font-bold text-emerald-900 tabular-nums">
                  {formatRupiah(data.totalUangBersih)}
                </p>
                <p className="mt-1.5 text-[11px] text-emerald-700">
                  Saldo {formatRupiah(data.totalSaldoEksisting)} − Titipan{" "}
                  {formatRupiah(data.totalTitipanAktif)}
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Total Pendapatan
                  </span>
                  <TrendingUp className="h-4 w-4 text-emerald-600" />
                </div>
                <p className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
                  {formatRupiah(data.totalPendapatan)}
                </p>
                <p className="mt-1.5 text-[11px] text-slate-500">
                  Passive: {formatRupiah(data.totalPassiveIncome)}
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Total Pengeluaran
                  </span>
                  <TrendingDown className="h-4 w-4 text-rose-500" />
                </div>
                <p className="mt-2 text-2xl font-bold text-rose-600 tabular-nums">
                  {formatRupiah(data.totalPengeluaran)}
                </p>
                <p className="mt-1.5 text-[11px] text-slate-500">
                  Batas Ideal ({data.pengaturan.persen_biaya_hidup}%):{" "}
                  {formatRupiah(data.batasPengeluaranIdeal)}
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Total Hemat Bulan Ini
                  </span>
                  <PiggyBank className="h-4 w-4 text-sky-600" />
                </div>
                <p
                  className={`mt-2 text-2xl font-bold tabular-nums ${
                    data.totalHemat >= 0 ? "text-emerald-700" : "text-rose-600"
                  }`}
                >
                  {formatRupiah(data.totalHemat)}
                </p>
                <p className="mt-1.5 text-[11px] text-slate-500">
                  Pendapatan − Pengeluaran
                </p>
              </div>
            </div>

            {/* Financial Revolution Indicators */}
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              {/* Status Offside / Aman */}
              <div
                className={`rounded-2xl border p-5 shadow-xs ${
                  data.statusOffside === "OFFSIDE"
                    ? "border-rose-200 bg-rose-50/60"
                    : "border-emerald-200 bg-emerald-50/50"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-slate-600">
                    Kontrol Pengeluaran ({data.pengaturan.persen_biaya_hidup}%)
                  </span>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                      data.statusOffside === "OFFSIDE"
                        ? "bg-rose-600 text-white"
                        : "bg-emerald-600 text-white"
                    }`}
                  >
                    {data.statusOffside}
                  </span>
                </div>
                <p
                  className={`mt-2.5 text-2xl font-bold tabular-nums ${
                    data.statusOffside === "OFFSIDE"
                      ? "text-rose-700"
                      : "text-emerald-800"
                  }`}
                >
                  {data.angkaOffside > 0
                    ? `+${formatRupiah(data.angkaOffside)}`
                    : formatRupiah(data.angkaOffside)}
                </p>
                <p className="mt-1.5 text-xs text-slate-600">
                  {data.statusOffside === "OFFSIDE"
                    ? "Pengeluaran melebihi batas ideal. Segera pangkas pos konsumtif."
                    : "Pengeluaran masih di bawah batas ideal."}
                </p>
              </div>

              {/* Rasio Passive Income */}
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Rasio Passive Income
                  </span>
                  <Coins className="h-4 w-4 text-emerald-600" />
                </div>
                <p className="mt-2.5 text-2xl font-bold text-slate-900 tabular-nums">
                  {data.rasioPassiveIncome.toFixed(1)}%
                </p>
                <p className="mt-1.5 text-xs text-slate-500">
                  Passive Income ({formatRupiah(data.totalPassiveIncome)}) ÷
                  Pengeluaran. Target kebebasan finansial: ≥ 100%.
                </p>
              </div>

              {/* Indikator Dana Cadangan */}
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Indikator Dana Cadangan
                  </span>
                  {data.bulanDanaCadangan >=
                  data.pengaturan.target_bulan_cadangan ? (
                    <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  ) : (
                    <AlertTriangle className="h-4 w-4 text-amber-500" />
                  )}
                </div>
                <p className="mt-2.5 text-2xl font-bold text-slate-900 tabular-nums">
                  {data.bulanDanaCadangan.toFixed(1)} Bulan
                </p>
                <p className="mt-1.5 text-xs text-slate-500">
                  Target minimal:{" "}
                  <strong>
                    {data.pengaturan.target_bulan_cadangan} bulan
                  </strong>{" "}
                  (rata-rata keluar{" "}
                  {formatRupiah(data.rataRataPengeluaranBulanan)}/bln).
                </p>
              </div>
            </div>

            {/* Progress Bar Alokasi 10-20-70 */}
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
              <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2 className="text-base font-bold text-slate-900">
                    Alokasi Aset {data.pengaturan.persen_investasi_aman}-
                    {data.pengaturan.persen_cadangan_hutang}-
                    {data.pengaturan.persen_biaya_hidup}
                  </h2>
                  <p className="text-xs text-slate-500">
                    Panduan pembagian pendapatan bulan{" "}
                    {NAMA_BULAN[activeBulan - 1]} {activeTahun}.
                  </p>
                </div>
                <Link
                  href="/pengaturan"
                  className="text-xs font-semibold text-emerald-700 hover:underline"
                >
                  Ubah Alokasi →
                </Link>
              </div>

              <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-3">
                <div className="rounded-xl border border-slate-100 bg-slate-50 p-4">
                  <div className="flex items-center justify-between text-xs font-semibold">
                    <span className="text-slate-700">
                      {data.pengaturan.persen_investasi_aman}% Investasi Aman
                      (Hari Tua)
                    </span>
                    <ShieldCheck className="h-4 w-4 text-emerald-600" />
                  </div>
                  <p className="mt-2 text-lg font-bold text-slate-900 tabular-nums">
                    {formatRupiah(data.targetInvestasiAman)}
                  </p>
                </div>

                <div className="rounded-xl border border-slate-100 bg-slate-50 p-4">
                  <div className="flex items-center justify-between text-xs font-semibold">
                    <span className="text-slate-700">
                      {data.pengaturan.persen_cadangan_hutang}% Cadangan /
                      Hutang / Tumbuh
                    </span>
                    <PiggyBank className="h-4 w-4 text-sky-600" />
                  </div>
                  <p className="mt-2 text-lg font-bold text-slate-900 tabular-nums">
                    {formatRupiah(data.targetCadanganHutang)}
                  </p>
                </div>

                <div className="rounded-xl border border-slate-100 bg-slate-50 p-4">
                  <div className="flex items-center justify-between text-xs font-semibold">
                    <span className="text-slate-700">
                      Maks {data.pengaturan.persen_biaya_hidup}% Biaya Hidup
                    </span>
                    <span
                      className={
                        data.statusOffside === "OFFSIDE"
                          ? "text-rose-600"
                          : "text-emerald-700"
                      }
                    >
                      {data.batasPengeluaranIdeal > 0
                        ? `${Math.round(
                            (data.totalPengeluaran /
                              data.batasPengeluaranIdeal) *
                              100
                          )}% terpakai`
                        : "0%"}
                    </span>
                  </div>
                  <p className="mt-2 text-lg font-bold text-slate-900 tabular-nums">
                    {formatRupiah(data.totalPengeluaran)}{" "}
                    <span className="text-xs font-normal text-slate-500">
                      / {formatRupiah(data.batasPengeluaranIdeal)}
                    </span>
                  </p>
                  <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-200">
                    <div
                      className={`h-full rounded-full transition-all ${
                        data.statusOffside === "OFFSIDE"
                          ? "bg-rose-600"
                          : "bg-emerald-600"
                      }`}
                      style={{
                        width: `${
                          data.batasPengeluaranIdeal > 0
                            ? Math.min(
                                100,
                                Math.round(
                                  (data.totalPengeluaran /
                                    data.batasPengeluaranIdeal) *
                                    100
                                )
                              )
                            : 0
                        }%`,
                      }}
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Charts Section */}
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              {/* Pie Chart Pengeluaran per Kategori */}
              <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
                <h2 className="text-base font-bold text-slate-900">
                  Pengeluaran per Kategori ({NAMA_BULAN[activeBulan - 1]})
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Distribusi pos pengeluaran keluarga bulan ini.
                </p>

                {data.pengeluaranPerKategori.length === 0 ? (
                  <div className="flex h-72 items-center justify-center text-sm text-slate-400">
                    Belum ada data pengeluaran pada bulan ini.
                  </div>
                ) : (
                  <div className="mt-4 h-72 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={data.pengeluaranPerKategori}
                          dataKey="value"
                          nameKey="name"
                          cx="50%"
                          cy="50%"
                          innerRadius={55}
                          outerRadius={90}
                          paddingAngle={2}
                        >
                          {data.pengeluaranPerKategori.map((_, index) => (
                            <Cell
                              key={`cell-${index}`}
                              fill={PIE_COLORS[index % PIE_COLORS.length]}
                            />
                          ))}
                        </Pie>
                        <RechartsTooltip
                          formatter={(value) => formatRupiah(Number(value))}
                        />
                        <Legend wrapperStyle={{ fontSize: "12px" }} />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </div>

              {/* Bar Chart Tren Pendapatan vs Pengeluaran */}
              <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
                <h2 className="text-base font-bold text-slate-900">
                  Tren Pendapatan vs Pengeluaran ({activeTahun})
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Perbandingan arus kas masuk dan keluar sepanjang tahun.
                </p>

                <div className="mt-4 h-72 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={data.trenBulanan}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis
                        dataKey="bulanLabel"
                        tick={{ fontSize: 11, fill: "#64748b" }}
                      />
                      <YAxis
                        tick={{ fontSize: 11, fill: "#64748b" }}
                        tickFormatter={(val: number) =>
                          val >= 1_000_000
                            ? `${(val / 1_000_000).toFixed(1)}jt`
                            : val >= 1_000
                            ? `${Math.round(val / 1_000)}rb`
                            : String(val)
                        }
                      />
                      <RechartsTooltip
                        formatter={(value) => formatRupiah(Number(value))}
                      />
                      <Legend wrapperStyle={{ fontSize: "12px" }} />
                      <Bar
                        dataKey="pendapatan"
                        name="Pendapatan"
                        fill="#059669"
                        radius={[4, 4, 0, 0]}
                      />
                      <Bar
                        dataKey="pengeluaran"
                        name="Pengeluaran"
                        fill="#e11d48"
                        radius={[4, 4, 0, 0]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>
          </>
        )
      )}
    </div>
  );
}

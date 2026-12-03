"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Plus,
  Pencil,
  Trash2,
  TrendingUp,
  Briefcase,
  Coins,
  PieChart,
  CheckCircle2,
  AlertCircle,
  X,
} from "lucide-react";
import { formatRupiah, formatTanggal } from "@/lib/format";
import {
  KATEGORI_PENDAPATAN_OPTIONS,
  KategoriPendapatan,
  klasifikasiIncomeFR,
  Rekening,
  Transaksi,
} from "@/types/finance";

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

function jenisIncomeBadgeClass(jenis: string): string {
  switch (jenis) {
    case "Passive Income":
      return "bg-emerald-50 text-emerald-700 border-emerald-200";
    case "Portfolio Income":
      return "bg-violet-50 text-violet-700 border-violet-200";
    default:
      return "bg-sky-50 text-sky-700 border-sky-200";
  }
}

export function PendapatanClient() {
  const [bulan, setBulan] = useState<number>(12);
  const [tahun, setTahun] = useState<number>(2026);
  const [filterJenis, setFilterJenis] = useState<string>("Semua");

  const [items, setItems] = useState<Transaksi[]>([]);
  const [rekeningList, setRekeningList] = useState<Rekening[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [configMissing, setConfigMissing] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<Transaksi | null>(null);

  const [tanggal, setTanggal] = useState("");
  const [namaItem, setNamaItem] = useState("");
  const [nominal, setNominal] = useState("");
  const [rekeningId, setRekeningId] = useState("");
  const [kategori, setKategori] = useState<KategoriPendapatan>("Gaji");
  const [catatan, setCatatan] = useState("");

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 3500);
  };

  const fetchData = useCallback(async (b: number, t: number) => {
    setLoading(true);
    try {
      const res = await fetch(
        `/api/transaksi?tipe=Pemasukan&bulan=${b}&tahun=${t}`,
        { cache: "no-store" }
      );
      const json = await res.json();
      if (!res.ok) {
        if (json?.code === "CONFIG_MISSING") {
          setConfigMissing(json.message);
        } else {
          setErrorMsg(json?.message ?? "Gagal memuat data pendapatan.");
        }
        return;
      }
      setConfigMissing(null);
      setErrorMsg(null);
      setItems(json.data ?? []);
      setRekeningList(json.rekening ?? []);
    } catch {
      setErrorMsg("Tidak dapat terhubung ke server.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const res = await fetch(
          `/api/transaksi?tipe=Pemasukan&bulan=${bulan}&tahun=${tahun}`,
          { cache: "no-store" }
        );
        const json = await res.json();
        if (!active) return;
        if (!res.ok) {
          if (json?.code === "CONFIG_MISSING") {
            setConfigMissing(json.message);
          } else {
            setErrorMsg(json?.message ?? "Gagal memuat data pendapatan.");
          }
          return;
        }
        setConfigMissing(null);
        setErrorMsg(null);
        setItems(json.data ?? []);
        setRekeningList(json.rekening ?? []);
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

  const rekeningMap = useMemo(() => {
    const map = new Map<string, Rekening>();
    for (const r of rekeningList) {
      map.set(r.id, r);
    }
    return map;
  }, [rekeningList]);

  const filteredItems = useMemo(() => {
    if (filterJenis === "Semua") return items;
    return items.filter((item) => item.jenis_fr === filterJenis);
  }, [items, filterJenis]);

  const summary = useMemo(() => {
    let total = 0;
    let activeIncome = 0;
    let passiveIncome = 0;
    let portfolioIncome = 0;
    for (const item of items) {
      total += item.nominal;
      if (item.jenis_fr === "Passive Income") passiveIncome += item.nominal;
      else if (item.jenis_fr === "Portfolio Income")
        portfolioIncome += item.nominal;
      else activeIncome += item.nominal;
    }
    return { total, activeIncome, passiveIncome, portfolioIncome };
  }, [items]);

  const openCreateModal = () => {
    setEditingItem(null);
    setTanggal(new Date().toISOString().slice(0, 10));
    setNamaItem("");
    setNominal("");
    setRekeningId(rekeningList[0]?.id ?? "");
    setKategori("Gaji");
    setCatatan("");
    setModalOpen(true);
  };

  const openEditModal = (item: Transaksi) => {
    setEditingItem(item);
    setTanggal(item.tanggal);
    setNamaItem(item.nama_item);
    setNominal(String(item.nominal));
    setRekeningId(item.rekening_id);
    setKategori(item.kategori as KategoriPendapatan);
    setCatatan(item.catatan);
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const numericNominal = Number(nominal.replace(/[^\d]/g, ""));
    if (!Number.isFinite(numericNominal) || numericNominal <= 0) {
      setErrorMsg("Nominal pendapatan harus lebih besar dari Rp 0.");
      return;
    }
    if (!rekeningId) {
      setErrorMsg("Pilih rekening tujuan terlebih dahulu.");
      return;
    }

    const jenisOtomatis = klasifikasiIncomeFR(kategori);
    setSubmitting(true);
    setErrorMsg(null);

    try {
      if (editingItem) {
        const res = await fetch(`/api/transaksi/${editingItem.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            tanggal,
            nama_item: namaItem,
            nominal: numericNominal,
            rekening_id: rekeningId,
            kategori,
            jenis_fr: jenisOtomatis,
            catatan,
          }),
        });
        const json = await res.json();
        if (!res.ok)
          throw new Error(json?.message ?? "Gagal memperbarui pendapatan.");
        showToast("Pendapatan diperbarui & saldo rekening disinkronkan.");
      } else {
        const res = await fetch("/api/transaksi", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            tanggal,
            tipe_transaksi: "Pemasukan",
            nama_item: namaItem,
            nominal: numericNominal,
            rekening_id: rekeningId,
            kategori,
            jenis_fr: jenisOtomatis,
            catatan,
          }),
        });
        const json = await res.json();
        if (!res.ok)
          throw new Error(json?.message ?? "Gagal mencatat pendapatan.");
        showToast("Pendapatan dicatat & saldo rekening tujuan bertambah.");
      }

      setModalOpen(false);
      await fetchData(bulan, tahun);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Terjadi kesalahan.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (item: Transaksi) => {
    const confirmed = window.confirm(
      `Hapus pendapatan "${item.nama_item}" (${formatRupiah(item.nominal)})? Saldo rekening akan disesuaikan otomatis.`
    );
    if (!confirmed) return;

    setErrorMsg(null);
    try {
      const res = await fetch(`/api/transaksi/${item.id}`, {
        method: "DELETE",
      });
      const json = await res.json();
      if (!res.ok)
        throw new Error(json?.message ?? "Gagal menghapus pendapatan.");
      showToast("Pendapatan dihapus & saldo rekening disesuaikan.");
      await fetchData(bulan, tahun);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Gagal menghapus.");
    }
  };

  const previewJenisIncome = klasifikasiIncomeFR(kategori);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Pendapatan Keluarga
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Catat seluruh sumber pemasukan dengan klasifikasi otomatis Active,
            Passive, dan Portfolio Income.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreateModal}
          disabled={Boolean(configMissing) || rekeningList.length === 0}
          className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-emerald-700 disabled:opacity-50"
        >
          <Plus className="h-4 w-4" />
          Catat Pendapatan
        </button>
      </div>

      {rekeningList.length === 0 && !loading && !configMissing && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          Belum ada rekening terdaftar. Tambahkan rekening di menu{" "}
          <strong>Dompet &amp; Rekening</strong> terlebih dahulu.
        </div>
      )}

      {configMissing && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          {configMissing}
        </div>
      )}

      {toastMsg && (
        <div className="flex items-center gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
          <span>{toastMsg}</span>
        </div>
      )}

      {errorMsg && (
        <div className="flex items-center justify-between rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          <span>{errorMsg}</span>
          <button
            type="button"
            onClick={() => setErrorMsg(null)}
            className="text-rose-500 hover:text-rose-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Summary Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Total Pendapatan
            </span>
            <TrendingUp className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-2.5 text-xl font-bold tracking-tight text-slate-900 tabular-nums">
            {formatRupiah(summary.total)}
          </p>
        </div>

        <div className="rounded-2xl border border-sky-200 bg-sky-50/50 p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-sky-800">
              Active Income
            </span>
            <Briefcase className="h-4 w-4 text-sky-600" />
          </div>
          <p className="mt-2.5 text-xl font-bold tracking-tight text-sky-900 tabular-nums">
            {formatRupiah(summary.activeIncome)}
          </p>
        </div>

        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-emerald-800">
              Passive Income
            </span>
            <Coins className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-2.5 text-xl font-bold tracking-tight text-emerald-900 tabular-nums">
            {formatRupiah(summary.passiveIncome)}
          </p>
        </div>

        <div className="rounded-2xl border border-violet-200 bg-violet-50/50 p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-violet-800">
              Portfolio Income
            </span>
            <PieChart className="h-4 w-4 text-violet-600" />
          </div>
          <p className="mt-2.5 text-xl font-bold tracking-tight text-violet-900 tabular-nums">
            {formatRupiah(summary.portfolioIncome)}
          </p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={bulan}
            onChange={(e) => setBulan(Number(e.target.value))}
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700"
          >
            {NAMA_BULAN.map((nama, idx) => (
              <option key={nama} value={idx + 1}>
                {nama}
              </option>
            ))}
          </select>
          <select
            value={tahun}
            onChange={(e) => setTahun(Number(e.target.value))}
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700"
          >
            {[tahun - 1, tahun, tahun + 1].map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
        </div>

        <select
          value={filterJenis}
          onChange={(e) => setFilterJenis(e.target.value)}
          className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700"
        >
          <option value="Semua">Semua Jenis Income</option>
          <option value="Active Income">Active Income</option>
          <option value="Passive Income">Passive Income</option>
          <option value="Portfolio Income">Portfolio Income</option>
        </select>
      </div>

      {/* Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
        {loading ? (
          <div className="p-8 text-center text-sm text-slate-500">
            Memuat data pendapatan...
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="p-10 text-center">
            <AlertCircle className="mx-auto h-8 w-8 text-slate-300" />
            <p className="mt-3 text-sm font-semibold text-slate-700">
              Belum ada pendapatan di periode ini
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Klik &ldquo;Catat Pendapatan&rdquo; untuk menambah pemasukan.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-3">Tanggal</th>
                  <th className="px-4 py-3">Sumber Pendapatan</th>
                  <th className="px-4 py-3">Kategori</th>
                  <th className="px-4 py-3">Klasifikasi FR</th>
                  <th className="px-4 py-3">Rekening Tujuan</th>
                  <th className="px-4 py-3 text-right">Nominal</th>
                  <th className="px-4 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredItems.map((item) => {
                  const rek = rekeningMap.get(item.rekening_id);
                  return (
                    <tr key={item.id} className="hover:bg-slate-50/80">
                      <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-600">
                        {formatTanggal(item.tanggal)}
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-semibold text-slate-900">
                          {item.nama_item}
                        </p>
                        {item.catatan && (
                          <p className="text-xs text-slate-400">
                            {item.catatan}
                          </p>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-600">
                        {item.kategori}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <span
                          className={`inline-flex rounded-lg border px-2 py-0.5 text-[11px] font-semibold ${jenisIncomeBadgeClass(
                            item.jenis_fr
                          )}`}
                        >
                          {item.jenis_fr}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-600">
                        {rek ? rek.nama_rekening : "Rekening terhapus"}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right font-bold text-emerald-600 tabular-nums">
                        +{formatRupiah(item.nominal)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEditModal(item)}
                            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                            title="Edit pendapatan"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(item)}
                            className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                            title="Hapus pendapatan"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal Form */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900">
                {editingItem ? "Edit Pendapatan" : "Catat Pendapatan"}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="mt-4 space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Tanggal
                  </label>
                  <input
                    type="date"
                    required
                    value={tanggal}
                    onChange={(e) => setTanggal(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Nominal (Rp)
                  </label>
                  <input
                    type="number"
                    min={1}
                    step={1}
                    required
                    value={nominal}
                    onChange={(e) => setNominal(e.target.value)}
                    placeholder="5000000"
                    className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 tabular-nums focus:border-emerald-500 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Sumber Pendapatan
                </label>
                <input
                  type="text"
                  required
                  value={namaItem}
                  onChange={(e) => setNamaItem(e.target.value)}
                  placeholder="Contoh: Gaji Bulanan, Dividen Saham BBCA, Sewa Ruko"
                  className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Rekening Tujuan
                  </label>
                  <select
                    required
                    value={rekeningId}
                    onChange={(e) => setRekeningId(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none"
                  >
                    {rekeningList.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.nama_rekening} ({formatRupiah(r.saldo_eksisting)})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Kategori
                  </label>
                  <select
                    value={kategori}
                    onChange={(e) =>
                      setKategori(e.target.value as KategoriPendapatan)
                    }
                    className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none"
                  >
                    {KATEGORI_PENDAPATAN_OPTIONS.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  Klasifikasi Otomatis Financial Revolution
                </p>
                <div className="mt-1">
                  <span
                    className={`inline-flex rounded-lg border px-2.5 py-0.5 text-xs font-semibold ${jenisIncomeBadgeClass(
                      previewJenisIncome
                    )}`}
                  >
                    {previewJenisIncome}
                  </span>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Catatan (Opsional)
                </label>
                <input
                  type="text"
                  value={catatan}
                  onChange={(e) => setCatatan(e.target.value)}
                  placeholder="Keterangan tambahan..."
                  className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                >
                  {submitting ? "Menyimpan..." : "Simpan Pendapatan"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Landmark,
  Smartphone,
  Banknote,
  Plus,
  Pencil,
  Trash2,
  RefreshCw,
  Wallet,
  ShieldCheck,
  AlertTriangle,
  CheckCircle2,
  X,
} from "lucide-react";
import { formatRupiah, formatWaktuSingkat } from "@/lib/format";
import {
  Rekening,
  TIPE_REKENING_OPTIONS,
  TipeRekening,
} from "@/types/finance";

interface SummaryData {
  totalSaldoEksisting: number;
  totalTitipanAktif: number;
  totalUangBersih: number;
}

type ModalMode =
  | { type: "closed" }
  | { type: "create" }
  | { type: "edit"; item: Rekening }
  | { type: "saldo"; item: Rekening };

function TipeIcon({ tipe }: { tipe: TipeRekening }) {
  if (tipe === "Bank") return <Landmark className="h-4 w-4 text-sky-600" />;
  if (tipe === "E-Wallet")
    return <Smartphone className="h-4 w-4 text-violet-600" />;
  return <Banknote className="h-4 w-4 text-emerald-600" />;
}

function tipeBadgeClass(tipe: TipeRekening): string {
  if (tipe === "Bank") return "bg-sky-50 text-sky-700 border-sky-200";
  if (tipe === "E-Wallet")
    return "bg-violet-50 text-violet-700 border-violet-200";
  return "bg-emerald-50 text-emerald-700 border-emerald-200";
}

export function DompetClient() {
  const [items, setItems] = useState<Rekening[]>([]);
  const [summary, setSummary] = useState<SummaryData>({
    totalSaldoEksisting: 0,
    totalTitipanAktif: 0,
    totalUangBersih: 0,
  });
  const [filterTipe, setFilterTipe] = useState<"Semua" | TipeRekening>("Semua");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [initLoading, setInitLoading] = useState(false);
  const [configMissing, setConfigMissing] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const [modal, setModal] = useState<ModalMode>({ type: "closed" });
  const [namaInput, setNamaInput] = useState("");
  const [tipeInput, setTipeInput] = useState<TipeRekening>("Bank");
  const [saldoInput, setSaldoInput] = useState("");

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 3500);
  };

  const fetchRekening = useCallback(async (withSpinner = true) => {
    if (withSpinner) {
      setLoading(true);
    }
    try {
      const res = await fetch("/api/rekening", { cache: "no-store" });
      const json = await res.json();
      if (!res.ok) {
        if (json?.code === "CONFIG_MISSING") {
          setConfigMissing(json.message);
        } else {
          setErrorMsg(json?.message ?? "Gagal memuat data rekening.");
        }
        return;
      }
      setConfigMissing(null);
      setErrorMsg(null);
      setItems(json.data ?? []);
      setSummary(
        json.summary ?? {
          totalSaldoEksisting: 0,
          totalTitipanAktif: 0,
          totalUangBersih: 0,
        }
      );
    } catch {
      setErrorMsg("Tidak dapat terhubung ke server.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    async function loadInitial() {
      try {
        const res = await fetch("/api/rekening", { cache: "no-store" });
        const json = await res.json();
        if (!active) return;
        if (!res.ok) {
          if (json?.code === "CONFIG_MISSING") {
            setConfigMissing(json.message);
          } else {
            setErrorMsg(json?.message ?? "Gagal memuat data rekening.");
          }
          return;
        }
        setConfigMissing(null);
        setErrorMsg(null);
        setItems(json.data ?? []);
        setSummary(
          json.summary ?? {
            totalSaldoEksisting: 0,
            totalTitipanAktif: 0,
            totalUangBersih: 0,
          }
        );
      } catch {
        if (active) setErrorMsg("Tidak dapat terhubung ke server.");
      } finally {
        if (active) setLoading(false);
      }
    }
    void loadInitial();
    return () => {
      active = false;
    };
  }, []);

  const handleInitSheets = async () => {
    setInitLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/init", { method: "POST" });
      const json = await res.json();
      if (!res.ok) {
        if (json?.code === "CONFIG_MISSING") {
          setConfigMissing(json.message);
        } else {
          setErrorMsg(json?.message ?? "Gagal inisialisasi Google Sheets.");
        }
        return;
      }
      showToast(
        json.alreadyReady
          ? "Semua 5 sheet & header sudah siap."
          : "Google Sheets berhasil diinisialisasi!"
      );
      await fetchRekening();
    } catch {
      setErrorMsg("Gagal menghubungi endpoint inisialisasi.");
    } finally {
      setInitLoading(false);
    }
  };

  const openCreateModal = () => {
    setNamaInput("");
    setTipeInput("Bank");
    setSaldoInput("0");
    setModal({ type: "create" });
  };

  const openEditModal = (item: Rekening) => {
    setNamaInput(item.nama_rekening);
    setTipeInput(item.tipe);
    setSaldoInput(String(item.saldo_eksisting));
    setModal({ type: "edit", item });
  };

  const openSaldoModal = (item: Rekening) => {
    setSaldoInput(String(item.saldo_eksisting));
    setModal({ type: "saldo", item });
  };

  const handleSubmitModal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (modal.type === "closed") return;

    const numericSaldo = Number(saldoInput.replace(/[^\d]/g, ""));
    if (!Number.isFinite(numericSaldo) || numericSaldo < 0) {
      setErrorMsg("Nominal saldo harus berupa angka 0 atau lebih.");
      return;
    }

    setSubmitting(true);
    setErrorMsg(null);
    try {
      if (modal.type === "create") {
        const res = await fetch("/api/rekening", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            nama_rekening: namaInput,
            tipe: tipeInput,
            saldo_eksisting: numericSaldo,
          }),
        });
        const json = await res.json();
        if (!res.ok) throw new Error(json?.message ?? "Gagal menambah rekening.");
        showToast("Rekening baru berhasil ditambahkan.");
      } else if (modal.type === "edit") {
        const res = await fetch(`/api/rekening/${modal.item.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            nama_rekening: namaInput,
            tipe: tipeInput,
            saldo_eksisting: numericSaldo,
          }),
        });
        const json = await res.json();
        if (!res.ok)
          throw new Error(json?.message ?? "Gagal memperbarui rekening.");
        showToast("Data rekening berhasil diperbarui.");
      } else if (modal.type === "saldo") {
        const res = await fetch(`/api/rekening/${modal.item.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ saldo_eksisting: numericSaldo }),
        });
        const json = await res.json();
        if (!res.ok)
          throw new Error(json?.message ?? "Gagal memperbarui saldo.");
        showToast(`Saldo ${modal.item.nama_rekening} diperbarui.`);
      }

      setModal({ type: "closed" });
      await fetchRekening();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Terjadi kesalahan.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (item: Rekening) => {
    const confirmed = window.confirm(
      `Hapus rekening "${item.nama_rekening}" (${formatRupiah(item.saldo_eksisting)})?`
    );
    if (!confirmed) return;

    setErrorMsg(null);
    try {
      const res = await fetch(`/api/rekening/${item.id}`, {
        method: "DELETE",
      });
      const json = await res.json();
      if (!res.ok)
        throw new Error(json?.message ?? "Gagal menghapus rekening.");
      showToast(`Rekening "${item.nama_rekening}" dihapus.`);
      await fetchRekening();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Gagal menghapus.");
    }
  };

  const filteredItems = useMemo(() => {
    if (filterTipe === "Semua") return items;
    return items.filter((item) => item.tipe === filterTipe);
  }, [items, filterTipe]);

  const breakdown = useMemo(() => {
    const totals: Record<TipeRekening, number> = {
      Bank: 0,
      "E-Wallet": 0,
      Cash: 0,
    };
    for (const item of items) {
      totals[item.tipe] = (totals[item.tipe] ?? 0) + item.saldo_eksisting;
    }
    return totals;
  }, [items]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Dompet &amp; Rekening
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Pantau kondisi keuangan eksisting keluarga (Bank, E-Wallet, dan
            Cash) yang tersimpan di Google Sheets.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleInitSheets}
            disabled={initLoading}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-700 shadow-xs hover:bg-slate-50 disabled:opacity-50"
          >
            <RefreshCw
              className={`h-4 w-4 ${initLoading ? "animate-spin" : ""}`}
            />
            Cek &amp; Inisialisasi Sheet
          </button>
          <button
            type="button"
            onClick={openCreateModal}
            disabled={Boolean(configMissing)}
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-emerald-700 disabled:opacity-50"
          >
            <Plus className="h-4 w-4" />
            Tambah Rekening
          </button>
        </div>
      </div>

      {/* Toast */}
      {toastMsg && (
        <div className="flex items-center gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* Config Missing Alert */}
      {configMissing && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5 text-amber-900">
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
            <div className="space-y-2 text-sm">
              <p className="font-semibold">
                Koneksi Google Sheets Belum Dikonfigurasi
              </p>
              <p className="text-amber-800">{configMissing}</p>
              <div className="rounded-xl bg-white/80 p-3.5 text-xs text-slate-700 border border-amber-200/70 space-y-1.5">
                <p className="font-semibold text-slate-900">
                  Langkah Setup Cepat:
                </p>
                <ol className="list-decimal list-inside space-y-1">
                  <li>
                    Salin <code className="font-mono">.env.example</code> menjadi{" "}
                    <code className="font-mono">.env.local</code> di folder
                    proyek.
                  </li>
                  <li>
                    Isi <code className="font-mono">GOOGLE_CLIENT_EMAIL</code>,{" "}
                    <code className="font-mono">GOOGLE_PRIVATE_KEY</code>, dan{" "}
                    <code className="font-mono">GOOGLE_SHEET_ID</code>.
                  </li>
                  <li>
                    Bagikan (Share) Google Sheet ke email Service Account
                    sebagai <strong>Editor</strong>, lalu muat ulang halaman
                    atau klik <strong>Cek &amp; Inisialisasi Sheet</strong>.
                  </li>
                </ol>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* General Error */}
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
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Total Saldo Eksisting
            </span>
            <Wallet className="h-4 w-4 text-slate-400" />
          </div>
          <p className="mt-2.5 text-2xl font-bold tracking-tight text-slate-900 tabular-nums">
            {formatRupiah(summary.totalSaldoEksisting)}
          </p>
          <div className="mt-3 flex flex-wrap gap-2 text-xs text-slate-500">
            <span>Bank: {formatRupiah(breakdown.Bank)}</span>
            <span>•</span>
            <span>E-Wallet: {formatRupiah(breakdown["E-Wallet"])}</span>
            <span>•</span>
            <span>Cash: {formatRupiah(breakdown.Cash)}</span>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Uang Titipan Aktif
            </span>
            <AlertTriangle className="h-4 w-4 text-amber-500" />
          </div>
          <p className="mt-2.5 text-2xl font-bold tracking-tight text-amber-700 tabular-nums">
            {formatRupiah(summary.totalTitipanAktif)}
          </p>
          <p className="mt-3 text-xs text-slate-500">
            Dana pihak lain yang masih dipegang (dikelola di menu Hutang &amp;
            Titipan).
          </p>
        </div>

        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-emerald-700">
              Total Uang Bersih Keluarga
            </span>
            <ShieldCheck className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-2.5 text-2xl font-bold tracking-tight text-emerald-900 tabular-nums">
            {formatRupiah(summary.totalUangBersih)}
          </p>
          <p className="mt-3 text-xs text-emerald-700">
            Total Saldo Eksisting dikurangi Uang Titipan yang masih dipegang.
          </p>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1">
          {(["Semua", ...TIPE_REKENING_OPTIONS] as const).map((tab) => {
            const active = filterTipe === tab;
            return (
              <button
                key={tab}
                type="button"
                onClick={() => setFilterTipe(tab)}
                className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                  active
                    ? "bg-slate-900 text-white"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {tab}
              </button>
            );
          })}
        </div>
        <span className="text-xs text-slate-500">
          Menampilkan {filteredItems.length} rekening
        </span>
      </div>

      {/* Rekening List */}
      {loading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="h-40 animate-pulse rounded-2xl border border-slate-200 bg-white p-5"
            />
          ))}
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <Wallet className="mx-auto h-9 w-9 text-slate-300" />
          <p className="mt-3 text-sm font-semibold text-slate-700">
            Belum ada data rekening
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Tambahkan Rekening Bank, E-Wallet, atau Cash untuk mulai memantau
            kondisi keuangan keluarga.
          </p>
          {!configMissing && (
            <button
              type="button"
              onClick={openCreateModal}
              className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
            >
              <Plus className="h-3.5 w-3.5" />
              Tambah Rekening Pertama
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredItems.map((item) => (
            <div
              key={item.id}
              className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition-shadow hover:shadow-sm"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold ${tipeBadgeClass(
                      item.tipe
                    )}`}
                  >
                    <TipeIcon tipe={item.tipe} />
                    {item.tipe}
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => openEditModal(item)}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                      title="Edit rekening"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(item)}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                      title="Hapus rekening"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                <h3 className="mt-3 text-base font-bold text-slate-900">
                  {item.nama_rekening}
                </h3>
                <p className="mt-1 text-2xl font-bold tracking-tight text-slate-900 tabular-nums">
                  {formatRupiah(item.saldo_eksisting)}
                </p>
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3">
                <span className="text-[11px] text-slate-400">
                  Diperbarui {formatWaktuSingkat(item.updated_at)}
                </span>
                <button
                  type="button"
                  onClick={() => openSaldoModal(item)}
                  className="rounded-lg bg-slate-100 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-200"
                >
                  Update Saldo
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal Form */}
      {modal.type !== "closed" && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900">
                {modal.type === "create" && "Tambah Rekening Baru"}
                {modal.type === "edit" && "Edit Rekening"}
                {modal.type === "saldo" &&
                  `Update Saldo — ${modal.item.nama_rekening}`}
              </h2>
              <button
                type="button"
                onClick={() => setModal({ type: "closed" })}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSubmitModal} className="mt-4 space-y-4">
              {modal.type !== "saldo" && (
                <>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700">
                      Nama Rekening / Dompet
                    </label>
                    <input
                      type="text"
                      required
                      value={namaInput}
                      onChange={(e) => setNamaInput(e.target.value)}
                      placeholder="Contoh: BCA Utama, GoPay, Dompet Tunai"
                      className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700">
                      Tipe
                    </label>
                    <select
                      value={tipeInput}
                      onChange={(e) =>
                        setTipeInput(e.target.value as TipeRekening)
                      }
                      className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                    >
                      {TIPE_REKENING_OPTIONS.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  </div>
                </>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Saldo Eksisting (Rp)
                </label>
                <input
                  type="number"
                  min={0}
                  step={1}
                  required
                  value={saldoInput}
                  onChange={(e) => setSaldoInput(e.target.value)}
                  placeholder="0"
                  className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 tabular-nums focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                />
                <p className="mt-1 text-xs text-slate-500">
                  Pratinjau:{" "}
                  <span className="font-semibold text-slate-700">
                    {formatRupiah(Number(saldoInput) || 0)}
                  </span>
                </p>
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setModal({ type: "closed" })}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                >
                  {submitting ? "Menyimpan..." : "Simpan"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

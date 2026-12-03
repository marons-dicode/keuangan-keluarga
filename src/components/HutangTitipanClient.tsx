"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Plus,
  Pencil,
  Trash2,
  CreditCard,
  ShieldCheck,
  AlertTriangle,
  CheckCircle2,
  Wallet,
  Scale,
  X,
} from "lucide-react";
import { formatRupiah, formatTanggal } from "@/lib/format";
import {
  Hutang,
  KategoriHutang,
  Rekening,
  StatusTitipan,
  UangTitipan,
} from "@/types/finance";

interface SummaryTitipan {
  totalSaldoEksisting: number;
  totalTitipanAktif: number;
  totalUangBersih: number;
}

export function HutangTitipanClient() {
  const [activeTab, setActiveTab] = useState<"hutang" | "titipan">("hutang");
  const [hutangList, setHutangList] = useState<Hutang[]>([]);
  const [titipanList, setTitipanList] = useState<UangTitipan[]>([]);
  const [rekeningList, setRekeningList] = useState<Rekening[]>([]);
  const [summary, setSummary] = useState<SummaryTitipan>({
    totalSaldoEksisting: 0,
    totalTitipanAktif: 0,
    totalUangBersih: 0,
  });

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [configMissing, setConfigMissing] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // Hutang Modal
  const [hutangModalOpen, setHutangModalOpen] = useState(false);
  const [editingHutang, setEditingHutang] = useState<Hutang | null>(null);
  const [pihak, setPihak] = useState("");
  const [nominalAwal, setNominalAwal] = useState("");
  const [sisaHutang, setSisaHutang] = useState("");
  const [cicilanBulanan, setCicilanBulanan] = useState("");
  const [kategoriHutang, setKategoriHutang] =
    useState<KategoriHutang>("Hutang Konsumtif");
  const [jatuhTempo, setJatuhTempo] = useState("");
  const [keteranganHutang, setKeteranganHutang] = useState("");

  // Bayar Cicilan Modal
  const [bayarItem, setBayarItem] = useState<Hutang | null>(null);
  const [bayarNominal, setBayarNominal] = useState("");
  const [bayarRekeningId, setBayarRekeningId] = useState("");
  const [bayarTanggal, setBayarTanggal] = useState("");
  const [bayarCatatan, setBayarCatatan] = useState("");

  // Titipan Modal
  const [titipanModalOpen, setTitipanModalOpen] = useState(false);
  const [editingTitipan, setEditingTitipan] = useState<UangTitipan | null>(
    null
  );
  const [namaPenitip, setNamaPenitip] = useState("");
  const [nominalTitipan, setNominalTitipan] = useState("");
  const [titipanRekeningId, setTitipanRekeningId] = useState("");
  const [keteranganTitipan, setKeteranganTitipan] = useState("");
  const [statusTitipan, setStatusTitipan] =
    useState<StatusTitipan>("Sedang Dipegang");

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 3500);
  };

  const fetchAll = useCallback(async () => {
    setLoading(true);
    try {
      const [resH, resT] = await Promise.all([
        fetch("/api/hutang", { cache: "no-store" }),
        fetch("/api/titipan", { cache: "no-store" }),
      ]);
      const jsonH = await resH.json();
      const jsonT = await resT.json();

      if (!resH.ok || !resT.ok) {
        const msg = jsonH?.message ?? jsonT?.message ?? "Gagal memuat data.";
        if (jsonH?.code === "CONFIG_MISSING" || jsonT?.code === "CONFIG_MISSING") {
          setConfigMissing(msg);
        } else {
          setErrorMsg(msg);
        }
        return;
      }

      setConfigMissing(null);
      setErrorMsg(null);
      setHutangList(jsonH.data ?? []);
      setTitipanList(jsonT.data ?? []);
      setRekeningList(jsonT.rekening ?? jsonH.rekening ?? []);
      setSummary(
        jsonT.summary ?? {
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
    async function load() {
      try {
        const [resH, resT] = await Promise.all([
          fetch("/api/hutang", { cache: "no-store" }),
          fetch("/api/titipan", { cache: "no-store" }),
        ]);
        const jsonH = await resH.json();
        const jsonT = await resT.json();
        if (!active) return;

        if (!resH.ok || !resT.ok) {
          const msg = jsonH?.message ?? jsonT?.message ?? "Gagal memuat data.";
          if (
            jsonH?.code === "CONFIG_MISSING" ||
            jsonT?.code === "CONFIG_MISSING"
          ) {
            setConfigMissing(msg);
          } else {
            setErrorMsg(msg);
          }
          return;
        }

        setConfigMissing(null);
        setErrorMsg(null);
        setHutangList(jsonH.data ?? []);
        setTitipanList(jsonT.data ?? []);
        setRekeningList(jsonT.rekening ?? jsonH.rekening ?? []);
        setSummary(
          jsonT.summary ?? {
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
    void load();
    return () => {
      active = false;
    };
  }, []);

  const rekeningMap = useMemo(() => {
    const map = new Map<string, Rekening>();
    for (const r of rekeningList) map.set(r.id, r);
    return map;
  }, [rekeningList]);

  const hutangSummary = useMemo(() => {
    let totalSisa = 0;
    let produktif = 0;
    let konsumtif = 0;
    for (const h of hutangList) {
      totalSisa += h.sisa_hutang;
      if (h.kategori_hutang === "Hutang Produktif") produktif += h.sisa_hutang;
      else konsumtif += h.sisa_hutang;
    }
    return { totalSisa, produktif, konsumtif };
  }, [hutangList]);

  // --- Hutang Handlers ---
  const openCreateHutang = () => {
    setEditingHutang(null);
    setPihak("");
    setNominalAwal("");
    setSisaHutang("");
    setCicilanBulanan("");
    setKategoriHutang("Hutang Konsumtif");
    setJatuhTempo("");
    setKeteranganHutang("");
    setHutangModalOpen(true);
  };

  const openEditHutang = (item: Hutang) => {
    setEditingHutang(item);
    setPihak(item.pihak);
    setNominalAwal(String(item.nominal_awal));
    setSisaHutang(String(item.sisa_hutang));
    setCicilanBulanan(String(item.cicilan_bulanan));
    setKategoriHutang(item.kategori_hutang);
    setJatuhTempo(item.jatuh_tempo);
    setKeteranganHutang(item.keterangan);
    setHutangModalOpen(true);
  };

  const handleSubmitHutang = async (e: React.FormEvent) => {
    e.preventDefault();
    const nomAwal = Number(nominalAwal);
    const sisa = sisaHutang === "" ? nomAwal : Number(sisaHutang);
    const cicilan = cicilanBulanan === "" ? 0 : Number(cicilanBulanan);

    if (!Number.isFinite(nomAwal) || nomAwal <= 0) {
      setErrorMsg("Nominal awal harus lebih besar dari Rp 0.");
      return;
    }

    setSubmitting(true);
    setErrorMsg(null);
    try {
      if (editingHutang) {
        const res = await fetch(`/api/hutang/${editingHutang.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            pihak,
            nominal_awal: nomAwal,
            sisa_hutang: sisa,
            cicilan_bulanan: cicilan,
            kategori_hutang: kategoriHutang,
            jatuh_tempo: jatuhTempo,
            keterangan: keteranganHutang,
          }),
        });
        const json = await res.json();
        if (!res.ok)
          throw new Error(json?.message ?? "Gagal memperbarui hutang.");
        showToast("Data hutang berhasil diperbarui.");
      } else {
        const res = await fetch("/api/hutang", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            pihak,
            nominal_awal: nomAwal,
            sisa_hutang: sisa,
            cicilan_bulanan: cicilan,
            kategori_hutang: kategoriHutang,
            jatuh_tempo: jatuhTempo,
            keterangan: keteranganHutang,
          }),
        });
        const json = await res.json();
        if (!res.ok) throw new Error(json?.message ?? "Gagal menambah hutang.");
        showToast("Catatan hutang baru ditambahkan.");
      }
      setHutangModalOpen(false);
      await fetchAll();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Terjadi kesalahan.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteHutang = async (item: Hutang) => {
    if (!window.confirm(`Hapus catatan hutang kepada "${item.pihak}"?`)) return;
    try {
      const res = await fetch(`/api/hutang/${item.id}`, { method: "DELETE" });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.message ?? "Gagal menghapus hutang.");
      showToast("Catatan hutang dihapus.");
      await fetchAll();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Gagal menghapus.");
    }
  };

  const openBayarModal = (item: Hutang) => {
    setBayarItem(item);
    const defaultBayar =
      item.cicilan_bulanan > 0
        ? Math.min(item.cicilan_bulanan, item.sisa_hutang)
        : item.sisa_hutang;
    setBayarNominal(String(defaultBayar));
    setBayarRekeningId(rekeningList[0]?.id ?? "");
    setBayarTanggal(new Date().toISOString().slice(0, 10));
    setBayarCatatan("");
  };

  const handleSubmitBayar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bayarItem) return;
    const nom = Number(bayarNominal);
    if (!Number.isFinite(nom) || nom <= 0) {
      setErrorMsg("Nominal cicilan harus lebih besar dari Rp 0.");
      return;
    }

    setSubmitting(true);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/hutang/${bayarItem.id}/bayar`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          rekening_id: bayarRekeningId,
          nominal_bayar: nom,
          tanggal: bayarTanggal,
          catatan: bayarCatatan,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.message ?? "Gagal mencatat cicilan.");
      setBayarItem(null);
      showToast(
        "Cicilan dibayar! Sisa hutang berkurang, transaksi tercatat, & saldo rekening terpotong."
      );
      await fetchAll();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Terjadi kesalahan.");
    } finally {
      setSubmitting(false);
    }
  };

  // --- Titipan Handlers ---
  const openCreateTitipan = () => {
    setEditingTitipan(null);
    setNamaPenitip("");
    setNominalTitipan("");
    setTitipanRekeningId(rekeningList[0]?.id ?? "");
    setKeteranganTitipan("");
    setStatusTitipan("Sedang Dipegang");
    setTitipanModalOpen(true);
  };

  const openEditTitipan = (item: UangTitipan) => {
    setEditingTitipan(item);
    setNamaPenitip(item.nama_penitip);
    setNominalTitipan(String(item.nominal));
    setTitipanRekeningId(item.rekening_id);
    setKeteranganTitipan(item.keterangan);
    setStatusTitipan(item.status);
    setTitipanModalOpen(true);
  };

  const handleSubmitTitipan = async (e: React.FormEvent) => {
    e.preventDefault();
    const nom = Number(nominalTitipan);
    if (!Number.isFinite(nom) || nom <= 0) {
      setErrorMsg("Nominal uang titipan harus lebih besar dari Rp 0.");
      return;
    }

    setSubmitting(true);
    setErrorMsg(null);
    try {
      if (editingTitipan) {
        const res = await fetch(`/api/titipan/${editingTitipan.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            nama_penitip: namaPenitip,
            nominal: nom,
            rekening_id: titipanRekeningId,
            keterangan: keteranganTitipan,
            status: statusTitipan,
          }),
        });
        const json = await res.json();
        if (!res.ok)
          throw new Error(json?.message ?? "Gagal memperbarui uang titipan.");
        showToast("Data uang titipan diperbarui.");
      } else {
        const res = await fetch("/api/titipan", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            nama_penitip: namaPenitip,
            nominal: nom,
            rekening_id: titipanRekeningId,
            keterangan: keteranganTitipan,
            status: statusTitipan,
          }),
        });
        const json = await res.json();
        if (!res.ok)
          throw new Error(json?.message ?? "Gagal menambah uang titipan.");
        showToast("Uang titipan dicatat & Uang Bersih Keluarga diperbarui.");
      }
      setTitipanModalOpen(false);
      await fetchAll();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Terjadi kesalahan.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleStatusTitipan = async (item: UangTitipan) => {
    const nextStatus: StatusTitipan =
      item.status === "Sedang Dipegang"
        ? "Sudah Dikembalikan"
        : "Sedang Dipegang";
    try {
      const res = await fetch(`/api/titipan/${item.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.message ?? "Gagal ubah status.");
      showToast(`Status titipan "${item.nama_penitip}" diubah ke ${nextStatus}.`);
      await fetchAll();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Terjadi kesalahan.");
    }
  };

  const handleDeleteTitipan = async (item: UangTitipan) => {
    if (!window.confirm(`Hapus catatan titipan dari "${item.nama_penitip}"?`))
      return;
    try {
      const res = await fetch(`/api/titipan/${item.id}`, { method: "DELETE" });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.message ?? "Gagal menghapus.");
      showToast("Catatan uang titipan dihapus.");
      await fetchAll();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Gagal menghapus.");
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Hutang &amp; Uang Titipan
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Pisahkan kewajiban hutang dan dana titipan pihak lain agar Total
            Uang Bersih Keluarga selalu akurat.
          </p>
        </div>
        {activeTab === "hutang" ? (
          <button
            type="button"
            onClick={openCreateHutang}
            disabled={Boolean(configMissing)}
            className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-slate-800 disabled:opacity-50"
          >
            <Plus className="h-4 w-4" />
            Tambah Hutang
          </button>
        ) : (
          <button
            type="button"
            onClick={openCreateTitipan}
            disabled={Boolean(configMissing) || rekeningList.length === 0}
            className="inline-flex items-center gap-2 rounded-xl bg-amber-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-amber-700 disabled:opacity-50"
          >
            <Plus className="h-4 w-4" />
            Tambah Uang Titipan
          </button>
        )}
      </div>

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

      {/* Summary Cards: Uang Bersih Keluarga & Sisa Hutang */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Total Saldo Eksisting
            </span>
            <Wallet className="h-4 w-4 text-slate-400" />
          </div>
          <p className="mt-2 text-xl font-bold text-slate-900 tabular-nums">
            {formatRupiah(summary.totalSaldoEksisting)}
          </p>
        </div>

        <div className="rounded-2xl border border-amber-200 bg-amber-50/50 p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-amber-800">
              Titipan Masih Dipegang
            </span>
            <AlertTriangle className="h-4 w-4 text-amber-600" />
          </div>
          <p className="mt-2 text-xl font-bold text-amber-900 tabular-nums">
            -{formatRupiah(summary.totalTitipanAktif)}
          </p>
        </div>

        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-emerald-800">
              Total Uang Bersih Keluarga
            </span>
            <ShieldCheck className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-2 text-xl font-bold text-emerald-900 tabular-nums">
            {formatRupiah(summary.totalUangBersih)}
          </p>
        </div>

        <div className="rounded-2xl border border-rose-200 bg-rose-50/50 p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-rose-800">
              Total Sisa Hutang
            </span>
            <Scale className="h-4 w-4 text-rose-600" />
          </div>
          <p className="mt-2 text-xl font-bold text-rose-900 tabular-nums">
            {formatRupiah(hutangSummary.totalSisa)}
          </p>
          <p className="mt-1 text-[11px] text-rose-700">
            Produktif: {formatRupiah(hutangSummary.produktif)} • Konsumtif:{" "}
            {formatRupiah(hutangSummary.konsumtif)}
          </p>
        </div>
      </div>

      {/* Tabs */}
      <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1">
        <button
          type="button"
          onClick={() => setActiveTab("hutang")}
          className={`rounded-lg px-4 py-2 text-xs font-semibold transition-colors ${
            activeTab === "hutang"
              ? "bg-slate-900 text-white"
              : "text-slate-600 hover:text-slate-900"
          }`}
        >
          Daftar Hutang ({hutangList.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("titipan")}
          className={`rounded-lg px-4 py-2 text-xs font-semibold transition-colors ${
            activeTab === "titipan"
              ? "bg-slate-900 text-white"
              : "text-slate-600 hover:text-slate-900"
          }`}
        >
          Uang Titipan ({titipanList.length})
        </button>
      </div>

      {/* Tab Content */}
      {loading ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          Memuat data hutang &amp; titipan...
        </div>
      ) : activeTab === "hutang" ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {hutangList.length === 0 ? (
            <div className="col-span-full rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
              Belum ada catatan hutang.
            </div>
          ) : (
            hutangList.map((item) => {
              const progress =
                item.nominal_awal > 0
                  ? Math.min(
                      100,
                      Math.round(
                        ((item.nominal_awal - item.sisa_hutang) /
                          item.nominal_awal) *
                          100
                      )
                    )
                  : 100;
              const lunas = item.sisa_hutang <= 0;

              return (
                <div
                  key={item.id}
                  className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <span
                        className={`inline-flex rounded-lg border px-2.5 py-0.5 text-xs font-semibold ${
                          item.kategori_hutang === "Hutang Produktif"
                            ? "border-sky-200 bg-sky-50 text-sky-700"
                            : "border-rose-200 bg-rose-50 text-rose-700"
                        }`}
                      >
                        {item.kategori_hutang}
                      </span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEditHutang(item)}
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteHutang(item)}
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>

                    <h3 className="mt-3 text-base font-bold text-slate-900">
                      {item.pihak}
                    </h3>
                    {item.keterangan && (
                      <p className="mt-0.5 text-xs text-slate-500">
                        {item.keterangan}
                      </p>
                    )}

                    <div className="mt-4 grid grid-cols-2 gap-3 text-xs">
                      <div>
                        <p className="text-slate-500">Sisa Hutang</p>
                        <p className="mt-0.5 text-lg font-bold text-rose-600 tabular-nums">
                          {formatRupiah(item.sisa_hutang)}
                        </p>
                      </div>
                      <div>
                        <p className="text-slate-500">Total Awal</p>
                        <p className="mt-0.5 text-sm font-semibold text-slate-700 tabular-nums">
                          {formatRupiah(item.nominal_awal)}
                        </p>
                      </div>
                    </div>

                    <div className="mt-3">
                      <div className="flex justify-between text-[11px] text-slate-500">
                        <span>Terbayar {progress}%</span>
                        {item.jatuh_tempo && (
                          <span>Jatuh tempo: {formatTanggal(item.jatuh_tempo)}</span>
                        )}
                      </div>
                      <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                        <div
                          className="h-full rounded-full bg-emerald-500 transition-all"
                          style={{ width: `${progress}%` }}
                        />
                      </div>
                    </div>
                  </div>

                  <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3">
                    <span className="text-xs text-slate-500">
                      Cicilan/bln:{" "}
                      <strong className="text-slate-700">
                        {formatRupiah(item.cicilan_bulanan)}
                      </strong>
                    </span>
                    {lunas ? (
                      <span className="rounded-lg bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700">
                        LUNAS
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => openBayarModal(item)}
                        disabled={rekeningList.length === 0}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
                      >
                        <CreditCard className="h-3.5 w-3.5" />
                        Bayar Cicilan
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
          {titipanList.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">
              Belum ada catatan uang titipan.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Nama Penitip</th>
                    <th className="px-4 py-3">Disimpan Di</th>
                    <th className="px-4 py-3">Keterangan</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Nominal</th>
                    <th className="px-4 py-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {titipanList.map((item) => {
                    const rek = rekeningMap.get(item.rekening_id);
                    const aktif = item.status === "Sedang Dipegang";
                    return (
                      <tr key={item.id} className="hover:bg-slate-50/80">
                        <td className="px-4 py-3 font-semibold text-slate-900">
                          {item.nama_penitip}
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-600">
                          {rek ? rek.nama_rekening : "Rekening terhapus"}
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-500">
                          {item.keterangan || "-"}
                        </td>
                        <td className="px-4 py-3">
                          <button
                            type="button"
                            onClick={() => handleToggleStatusTitipan(item)}
                            className={`inline-flex rounded-lg border px-2.5 py-0.5 text-xs font-semibold ${
                              aktif
                                ? "border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100"
                                : "border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                            }`}
                            title="Klik untuk ubah status"
                          >
                            {item.status}
                          </button>
                        </td>
                        <td className="px-4 py-3 text-right font-bold text-slate-900 tabular-nums">
                          {formatRupiah(item.nominal)}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => openEditTitipan(item)}
                              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                            >
                              <Pencil className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteTitipan(item)}
                              className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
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
      )}

      {/* Modal Hutang */}
      {hutangModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900">
                {editingHutang ? "Edit Catatan Hutang" : "Tambah Hutang Baru"}
              </h2>
              <button
                type="button"
                onClick={() => setHutangModalOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleSubmitHutang} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Nama Pihak / Lembaga
                </label>
                <input
                  type="text"
                  required
                  value={pihak}
                  onChange={(e) => setPihak(e.target.value)}
                  placeholder="Contoh: KPR Bank Mandiri, Pinjaman Usaha"
                  className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
                />
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Nominal Awal (Rp)
                  </label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={nominalAwal}
                    onChange={(e) => setNominalAwal(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Sisa Hutang (Rp)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={sisaHutang}
                    onChange={(e) => setSisaHutang(e.target.value)}
                    placeholder="Kosongkan = sama dg awal"
                    className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm tabular-nums"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Cicilan Bulanan (Rp)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={cicilanBulanan}
                    onChange={(e) => setCicilanBulanan(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Kategori Hutang
                  </label>
                  <select
                    value={kategoriHutang}
                    onChange={(e) =>
                      setKategoriHutang(e.target.value as KategoriHutang)
                    }
                    className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm"
                  >
                    <option value="Hutang Konsumtif">Hutang Konsumtif</option>
                    <option value="Hutang Produktif">Hutang Produktif</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Jatuh Tempo (Opsional)
                  </label>
                  <input
                    type="date"
                    value={jatuhTempo}
                    onChange={(e) => setJatuhTempo(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Keterangan
                  </label>
                  <input
                    type="text"
                    value={keteranganHutang}
                    onChange={(e) => setKeteranganHutang(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setHutangModalOpen(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
                >
                  {submitting ? "Menyimpan..." : "Simpan"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Bayar Cicilan */}
      {bayarItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900">
                Bayar Cicilan — {bayarItem.pihak}
              </h2>
              <button
                type="button"
                onClick={() => setBayarItem(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-1 text-xs text-slate-500">
              Sisa hutang saat ini: {formatRupiah(bayarItem.sisa_hutang)}.
              Pembayaran akan otomatis tercatat di Pengeluaran (Cicilan) dan
              memotong saldo rekening.
            </p>
            <form onSubmit={handleSubmitBayar} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Tanggal Pembayaran
                </label>
                <input
                  type="date"
                  required
                  value={bayarTanggal}
                  onChange={(e) => setBayarTanggal(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Nominal Bayar (Rp)
                </label>
                <input
                  type="number"
                  min={1}
                  required
                  value={bayarNominal}
                  onChange={(e) => setBayarNominal(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Rekening Pembayar
                </label>
                <select
                  required
                  value={bayarRekeningId}
                  onChange={(e) => setBayarRekeningId(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm"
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
                  Catatan (Opsional)
                </label>
                <input
                  type="text"
                  value={bayarCatatan}
                  onChange={(e) => setBayarCatatan(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
                />
              </div>
              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setBayarItem(null)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
                >
                  {submitting ? "Memproses..." : "Catat Pembayaran"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Uang Titipan */}
      {titipanModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900">
                {editingTitipan ? "Edit Uang Titipan" : "Tambah Uang Titipan"}
              </h2>
              <button
                type="button"
                onClick={() => setTitipanModalOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleSubmitTitipan} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Nama Penitip
                </label>
                <input
                  type="text"
                  required
                  value={namaPenitip}
                  onChange={(e) => setNamaPenitip(e.target.value)}
                  placeholder="Contoh: Ibu / Arisan RT / Rekan Kantor"
                  className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Nominal (Rp)
                </label>
                <input
                  type="number"
                  min={1}
                  required
                  value={nominalTitipan}
                  onChange={(e) => setNominalTitipan(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Disimpan di Rekening
                </label>
                <select
                  required
                  value={titipanRekeningId}
                  onChange={(e) => setTitipanRekeningId(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm"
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
                  Status
                </label>
                <select
                  value={statusTitipan}
                  onChange={(e) =>
                    setStatusTitipan(e.target.value as StatusTitipan)
                  }
                  className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm"
                >
                  <option value="Sedang Dipegang">Sedang Dipegang</option>
                  <option value="Sudah Dikembalikan">Sudah Dikembalikan</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Keterangan
                </label>
                <input
                  type="text"
                  value={keteranganTitipan}
                  onChange={(e) => setKeteranganTitipan(e.target.value)}
                  placeholder="Contoh: Dana kas arisan bulan Desember"
                  className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
                />
              </div>
              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setTitipanModalOpen(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-xl bg-amber-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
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

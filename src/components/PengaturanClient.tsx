"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, RotateCcw, Save, Settings } from "lucide-react";

export function PengaturanClient() {
  const [aman, setAman] = useState(10);
  const [cadangan, setCadangan] = useState(20);
  const [hidup, setHidup] = useState(70);
  const [targetBulan, setTargetBulan] = useState(6);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const res = await fetch("/api/pengaturan", { cache: "no-store" });
        const json = await res.json();
        if (!active) return;
        if (!res.ok) {
          setErrorMsg(json?.message ?? "Gagal memuat pengaturan.");
          return;
        }
        const d = json.data;
        if (d) {
          setAman(d.persen_investasi_aman);
          setCadangan(d.persen_cadangan_hutang);
          setHidup(d.persen_biaya_hidup);
          setTargetBulan(d.target_bulan_cadangan);
        }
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

  const totalPersen = aman + cadangan + hidup;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setToastMsg(null);

    if (totalPersen !== 100) {
      setErrorMsg(
        `Total alokasi harus tepat 100% (saat ini ${totalPersen}%).`
      );
      return;
    }

    setSaving(true);
    try {
      const res = await fetch("/api/pengaturan", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          persen_investasi_aman: aman,
          persen_cadangan_hutang: cadangan,
          persen_biaya_hidup: hidup,
          target_bulan_cadangan: targetBulan,
        }),
      });
      const json = await res.json();
      if (!res.ok)
        throw new Error(json?.message ?? "Gagal menyimpan pengaturan.");
      setToastMsg("Pengaturan Financial Revolution berhasil disimpan!");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Terjadi kesalahan.");
    } finally {
      setSaving(false);
    }
  };

  const resetDefault = () => {
    setAman(10);
    setCadangan(20);
    setHidup(70);
    setTargetBulan(6);
  };

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Pengaturan Financial Revolution
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Sesuaikan persentase alokasi aset keluarga dan target dana cadangan.
        </p>
      </div>

      {toastMsg && (
        <div className="flex items-center gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
          <span>{toastMsg}</span>
        </div>
      )}

      {errorMsg && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          {errorMsg}
        </div>
      )}

      <form
        onSubmit={handleSave}
        className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs space-y-5"
      >
        {loading ? (
          <p className="text-sm text-slate-500">Memuat pengaturan...</p>
        ) : (
          <>
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-800">
              <Settings className="h-4 w-4 text-emerald-600" />
              <span>Alokasi Pendapatan (Total harus 100%)</span>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Investasi Aman / Hari Tua (%)
                </label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  required
                  value={aman}
                  onChange={(e) => setAman(Number(e.target.value))}
                  className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-semibold tabular-nums"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Hutang / Cadangan / Tumbuh (%)
                </label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  required
                  value={cadangan}
                  onChange={(e) => setCadangan(Number(e.target.value))}
                  className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-semibold tabular-nums"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Maksimal Biaya Hidup (%)
                </label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  required
                  value={hidup}
                  onChange={(e) => setHidup(Number(e.target.value))}
                  className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-semibold tabular-nums"
                />
              </div>
            </div>

            <div className="rounded-xl bg-slate-50 px-4 py-3 text-xs flex items-center justify-between">
              <span className="text-slate-600">Total Alokasi Saat Ini:</span>
              <span
                className={`font-bold ${
                  totalPersen === 100 ? "text-emerald-700" : "text-rose-600"
                }`}
              >
                {totalPersen}%
              </span>
            </div>

            <div className="border-t border-slate-100 pt-4">
              <label className="block text-xs font-semibold text-slate-700">
                Target Dana Cadangan (Bulan Pengeluaran)
              </label>
              <input
                type="number"
                min={1}
                max={36}
                required
                value={targetBulan}
                onChange={(e) => setTargetBulan(Number(e.target.value))}
                className="mt-1.5 w-40 rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-semibold tabular-nums"
              />
              <p className="mt-1 text-xs text-slate-500">
                Rekomendasi Tung Desem Waringin: minimal 6 bulan pengeluaran
                rutin keluarga.
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <button
                type="button"
                onClick={resetDefault}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset Default (10-20-70)
              </button>
              <button
                type="submit"
                disabled={saving || totalPersen !== 100}
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
              >
                <Save className="h-4 w-4" />
                {saving ? "Menyimpan..." : "Simpan Pengaturan"}
              </button>
            </div>
          </>
        )}
      </form>
    </div>
  );
}

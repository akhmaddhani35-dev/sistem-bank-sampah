"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  collection,
  doc,
  getDocs,
  runTransaction,
} from "firebase/firestore";
import {
  AlertCircle,
  ArrowUpFromLine,
  Banknote,
  CheckCircle2,
  Loader2,
  Printer,
  RefreshCw,
  Search,
  User,
  Wallet,
} from "lucide-react";
import { AuthGuard, useAuth } from "@/components/AuthGuard";
import { ReceiptModal } from "@/components/ReceiptModal";
import { useToast } from "@/components/ToastProvider";
import { COLLECTIONS, db } from "@/lib/firebase";
import { formatRupiah, generateNoTransaksi } from "@/lib/format";
import type { Penarikan, Pengguna, ReceiptData } from "@/types";

const MIN_PENARIKAN = 10000;
const QUICK_AMOUNTS = [10000, 20000, 50000];

function AdminTarikContent() {
  const adminUser = useAuth();
  const toast = useToast();

  const [nasabahList, setNasabahList] = useState<Pengguna[]>([]);
  const [loading, setLoading] = useState(true);

  const [searchQuery, setSearchQuery] = useState("");
  const [selectedNasabahId, setSelectedNasabahId] = useState("");
  const [nominalInput, setNominalInput] = useState("");
  const [catatan, setCatatan] = useState("");

  const [formError, setFormError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [receipt, setReceipt] = useState<ReceiptData | null>(null);

  const fetchNasabah = useCallback(async () => {
    try {
      const snap = await getDocs(collection(db, COLLECTIONS.PENGGUNA));
      const data = snap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<Pengguna, "id">) }))
        .filter((u) => u.role === "nasabah")
        .sort((a, b) =>
          (a.kode_nasabah ?? "").localeCompare(b.kode_nasabah ?? "")
        );
      setNasabahList(data);
    } catch (err) {
      console.error("Failed loading nasabah:", err);
      toast.error("Gagal memuat data nasabah.");
    } finally {
      setLoading(false);
    }
  }, [toast]);

  const handleRefresh = () => {
    setLoading(true);
    void fetchNasabah();
  };

  useEffect(() => {
    let active = true;
    void Promise.resolve().then(() => {
      if (active) {
        void fetchNasabah();
      }
    });
    return () => {
      active = false;
    };
  }, [fetchNasabah]);

  const filteredNasabah = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return nasabahList;
    return nasabahList.filter(
      (n) =>
        (n.kode_nasabah ?? "").toLowerCase().includes(q) ||
        n.nama.toLowerCase().includes(q) ||
        n.username.toLowerCase().includes(q)
    );
  }, [nasabahList, searchQuery]);

  const selectedNasabah = useMemo(
    () => nasabahList.find((n) => n.id === selectedNasabahId) ?? null,
    [nasabahList, selectedNasabahId]
  );

  const saldoTersedia = selectedNasabah ? Number(selectedNasabah.saldo) || 0 : 0;
  const parsedNominal = Number(nominalInput);
  const nominalVal =
    Number.isFinite(parsedNominal) && parsedNominal > 0
      ? Math.round(parsedNominal)
      : 0;
  const sisaSaldo = saldoTersedia - nominalVal;

  const isBelowMinimum = nominalVal > 0 && nominalVal < MIN_PENARIKAN;
  const exceedsBalance = Boolean(selectedNasabah) && nominalVal > saldoTersedia;

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (isSubmitting) return;

    setFormError("");

    if (!selectedNasabah) {
      const msg = "Silakan pilih nasabah terlebih dahulu!";
      setFormError(msg);
      toast.error(msg);
      return;
    }

    if (!Number.isFinite(parsedNominal) || parsedNominal <= 0) {
      const msg = "Masukkan nominal penarikan yang valid!";
      setFormError(msg);
      toast.error(msg);
      return;
    }

    if (!Number.isInteger(parsedNominal)) {
      const msg = "Nominal penarikan harus berupa bilangan bulat Rupiah!";
      setFormError(msg);
      toast.error(msg);
      return;
    }

    // BR-05: Minimal penarikan Rp10.000
    if (nominalVal < MIN_PENARIKAN) {
      const msg = "Minimal penarikan saldo adalah Rp10.000!";
      setFormError(msg);
      toast.error(msg);
      return;
    }

    // BR-06: Tidak boleh melebihi saldo tersedia
    if (nominalVal > saldoTersedia) {
      const msg = "Nominal penarikan melebihi saldo tersedia!";
      setFormError(msg);
      toast.error(msg);
      return;
    }

    setIsSubmitting(true);
    try {
      const now = new Date();
      const nowIso = now.toISOString();
      const noTransaksi = generateNoTransaksi("TRK", now);

      const createdPenarikan = await runTransaction(db, async (transaction) => {
        const nasabahRef = doc(db, COLLECTIONS.PENGGUNA, selectedNasabah.id);
        const nasabahSnap = await transaction.get(nasabahRef);

        if (!nasabahSnap.exists()) {
          throw new Error("Data nasabah tidak ditemukan di database!");
        }

        const latestData = nasabahSnap.data() as Omit<Pengguna, "id">;
        const latestSaldo = Number(latestData.saldo) || 0;

        if (nominalVal < MIN_PENARIKAN) {
          throw new Error("Minimal penarikan saldo adalah Rp10.000!");
        }

        if (nominalVal > latestSaldo) {
          throw new Error("Nominal penarikan melebihi saldo tersedia!");
        }

        const saldoSesudah = latestSaldo - nominalVal;
        const penarikanRef = doc(collection(db, COLLECTIONS.PENARIKAN));

        const payload: Omit<Penarikan, "id"> = {
          no_transaksi: noTransaksi,
          tanggal: nowIso,
          id_nasabah: selectedNasabah.id,
          kode_nasabah: latestData.kode_nasabah ?? "",
          nama_nasabah: latestData.nama,
          id_admin: adminUser.id,
          nama_admin: adminUser.nama,
          nominal: nominalVal,
          saldo_sebelum: latestSaldo,
          saldo_sesudah: saldoSesudah,
          catatan: catatan.trim(),
        };

        transaction.set(penarikanRef, payload);
        transaction.update(nasabahRef, {
          saldo: saldoSesudah,
          updated_at: nowIso,
        });

        return {
          id: penarikanRef.id,
          ...payload,
        } as Penarikan;
      });

      toast.success(
        `Penarikan ${createdPenarikan.no_transaksi} sebesar ${formatRupiah(
          createdPenarikan.nominal
        )} berhasil!`
      );
      setReceipt({ type: "tarik", penarikan: createdPenarikan });
      setNominalInput("");
      setCatatan("");
      await fetchNasabah();
    } catch (err) {
      console.error("Penarikan transaction failed:", err);
      const msg =
        err instanceof Error
          ? err.message
          : "Gagal memproses transaksi penarikan saldo.";
      setFormError(msg);
      toast.error(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header — Terracotta accent distinguishes Tarik from Setor */}
      <div className="flex flex-col gap-3 border-b border-[#E5E3DC] pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-semibold tracking-[0.16em] text-[#A84420] uppercase">
            Loket Layanan — Penarikan Tunai
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-[#171816]">
            Transaksi Penarikan Saldo Tunai
          </h1>
          <p className="mt-1 text-sm text-[#5E645F]">
            Proses pencairan saldo tabungan nasabah dengan verifikasi saldo
            real-time secara atomik.
          </p>
        </div>

        <button
          type="button"
          onClick={handleRefresh}
          disabled={loading}
          className="inline-flex items-center self-start sm:self-auto gap-2 rounded-xl border border-[#E5E3DC] bg-white px-4 py-2.5 text-xs font-semibold text-[#171816] shadow-[0_1px_3px_rgba(14,58,42,0.04)] transition-colors hover:bg-[#FAFAF7] disabled:opacity-50 cursor-pointer"
        >
          <RefreshCw
            className={`h-3.5 w-3.5 text-[#5E645F] ${loading ? "animate-spin" : ""}`}
          />
          <span>Segarkan Saldo</span>
        </button>
      </div>

      {/* 2-Column Layout: Form Left / Summary & Terracotta Deduction Card Right */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
        {/* Left Form Panel */}
        <div className="lg:col-span-7 rounded-2xl border border-[#E5E3DC] bg-white p-5 sm:p-6 shadow-[0_1px_3px_rgba(14,58,42,0.04)]">
          <div className="flex items-center gap-2.5 pb-4 border-b border-[#EFECE4]">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#FBF0EC] text-[#A84420]">
              <Banknote className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-[#171816]">
                Formulir Penarikan Tunai
              </h2>
              <p className="text-xs text-[#5E645F]">
                Minimal penarikan Rp10.000 dan tidak melebihi saldo tersedia
              </p>
            </div>
          </div>

          {formError && (
            <div
              role="alert"
              className="mt-4 flex items-start gap-2 rounded-xl border border-[#A84420]/30 bg-[#FBF0EC] px-3.5 py-2.5 text-xs font-medium text-[#A84420]"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#A84420]" />
              <span>{formError}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-5 space-y-5" noValidate>
            {/* Select Nasabah */}
            <div className="space-y-2.5">
              <label
                htmlFor="select_nasabah_tarik"
                className="block text-xs font-semibold text-[#171816]"
              >
                Pilih Nasabah <span className="text-[#A84420]">*</span>
              </label>

              <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#5E645F]" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Cari nama atau kode nasabah..."
                  className="w-full rounded-xl border border-[#DDD9CE] bg-white py-2 pr-3 pl-9 text-xs text-[#171816] placeholder:text-[#5E645F]/60 focus:border-[#A84420] focus:outline-none focus:ring-3 focus:ring-[#A84420]/15"
                />
              </div>

              <select
                id="select_nasabah_tarik"
                value={selectedNasabahId}
                onChange={(e) => {
                  setSelectedNasabahId(e.target.value);
                  setNominalInput("");
                  setFormError("");
                }}
                disabled={loading || isSubmitting}
                className="w-full rounded-xl border border-[#DDD9CE] bg-white px-3.5 py-2.5 text-sm font-medium text-[#171816] focus:border-[#A84420] focus:outline-none focus:ring-3 focus:ring-[#A84420]/15 disabled:opacity-60"
              >
                <option value="">
                  {loading
                    ? "Memuat daftar nasabah..."
                    : "-- Pilih Nasabah Terdaftar --"}
                </option>
                {filteredNasabah.map((n) => (
                  <option key={n.id} value={n.id}>
                    {n.kode_nasabah ? `[${n.kode_nasabah}] ` : ""}
                    {n.nama} — Saldo: {formatRupiah(n.saldo)}
                  </option>
                ))}
              </select>
            </div>

            {/* Nominal Input & Quick Amount Pills */}
            <div>
              <label
                htmlFor="nominal_penarikan"
                className="mb-1.5 block text-xs font-semibold text-[#171816]"
              >
                Nominal Penarikan (Rp) <span className="text-[#A84420]">*</span>
              </label>
              <div className="relative">
                <span className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 font-mono text-sm font-bold text-[#5E645F]">
                  Rp
                </span>
                <input
                  id="nominal_penarikan"
                  type="number"
                  min="10000"
                  step="1000"
                  value={nominalInput}
                  onChange={(e) => {
                    setNominalInput(e.target.value);
                    if (formError) setFormError("");
                  }}
                  disabled={!selectedNasabah || isSubmitting}
                  placeholder="Minimal 10000"
                  className={`w-full rounded-xl border py-3 pr-4 pl-10 font-mono tabular-nums text-base font-bold text-[#171816] placeholder:font-sans placeholder:font-normal placeholder:text-[#5E645F]/60 focus:outline-none focus:ring-3 disabled:cursor-not-allowed disabled:bg-[#F6F5F0] disabled:opacity-60 ${
                    exceedsBalance || isBelowMinimum
                      ? "border-[#A84420] bg-[#FBF0EC]/50 focus:border-[#A84420] focus:ring-[#A84420]/15"
                      : "border-[#DDD9CE] bg-white focus:border-[#A84420] focus:ring-[#A84420]/15"
                  }`}
                />
              </div>

              {isBelowMinimum && (
                <p className="mt-1.5 text-xs font-medium text-[#A84420]">
                  Minimal penarikan saldo adalah Rp10.000!
                </p>
              )}
              {exceedsBalance && (
                <p className="mt-1.5 text-xs font-medium text-[#A84420]">
                  Nominal penarikan melebihi saldo tersedia!
                </p>
              )}

              <div className="mt-3 flex flex-wrap gap-2">
                {QUICK_AMOUNTS.map((amt) => {
                  const disabledQuick =
                    !selectedNasabah || saldoTersedia < amt || isSubmitting;
                  const isActive = nominalVal === amt;
                  return (
                    <button
                      key={amt}
                      type="button"
                      disabled={disabledQuick}
                      onClick={() => {
                        setNominalInput(String(amt));
                        setFormError("");
                      }}
                      className={`rounded-xl border px-3 py-1.5 font-mono tabular-nums text-xs font-semibold transition-all cursor-pointer disabled:cursor-not-allowed disabled:opacity-40 ${
                        isActive
                          ? "border-[#A84420] bg-[#A84420] text-white"
                          : "border-[#E5E3DC] bg-white text-[#171816] hover:border-[#A84420]/40 hover:bg-[#FBF0EC] hover:text-[#A84420]"
                      }`}
                    >
                      {formatRupiah(amt)}
                    </button>
                  );
                })}
                <button
                  type="button"
                  disabled={
                    !selectedNasabah ||
                    saldoTersedia < MIN_PENARIKAN ||
                    isSubmitting
                  }
                  onClick={() => {
                    setNominalInput(String(Math.floor(saldoTersedia)));
                    setFormError("");
                  }}
                  className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer disabled:cursor-not-allowed disabled:opacity-40 ${
                    selectedNasabah &&
                    saldoTersedia >= MIN_PENARIKAN &&
                    nominalVal === Math.floor(saldoTersedia)
                      ? "border-[#A84420] bg-[#A84420] text-white"
                      : "border-[#A84420]/30 bg-[#FBF0EC] text-[#A84420] hover:bg-[#F5E0D8]"
                  }`}
                >
                  Tarik Semua
                </button>
              </div>
            </div>

            {/* Optional Notes */}
            <div>
              <label
                htmlFor="catatan_tarik"
                className="mb-1.5 block text-xs font-semibold text-[#171816]"
              >
                Catatan (Opsional)
              </label>
              <input
                id="catatan_tarik"
                type="text"
                value={catatan}
                onChange={(e) => setCatatan(e.target.value)}
                disabled={isSubmitting}
                placeholder="Contoh: Penarikan tunai di loket utama"
                className="w-full rounded-xl border border-[#DDD9CE] bg-white px-3.5 py-2.5 text-sm text-[#171816] placeholder:text-[#5E645F]/60 focus:border-[#A84420] focus:outline-none focus:ring-3 focus:ring-[#A84420]/15 disabled:opacity-60"
              />
            </div>

            <button
              type="submit"
              disabled={isSubmitting || !selectedNasabah}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#A84420] px-5 py-3.5 text-sm font-semibold tracking-wide text-white transition-colors hover:bg-[#8C3618] active:scale-[0.995] disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>MEMPROSES PENARIKAN...</span>
                </>
              ) : (
                <>
                  <ArrowUpFromLine className="h-4 w-4" />
                  <span>PROSES PENARIKAN &amp; CETAK STRUK</span>
                  <Printer className="h-4 w-4" />
                </>
              )}
            </button>
          </form>
        </div>

        {/* Right Summary Card with Terracotta Deduction Projection */}
        <div className="lg:col-span-5">
          <div className="rounded-2xl border border-[#E5E3DC] bg-white p-5 sm:p-6 shadow-[0_1px_3px_rgba(14,58,42,0.04)]">
            <h2 className="text-base font-bold text-[#171816]">
              Proyeksi Pemotongan Saldo
            </h2>
            <p className="mt-0.5 text-xs text-[#5E645F]">
              Ringkasan saldo real-time sebelum pencairan tunai diproses.
            </p>

            {!selectedNasabah ? (
              <div className="mt-5 flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#DDD9CE] bg-[#F6F5F0]/75 px-6 py-10 text-center">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#E5E3DC] bg-white text-[#5E645F]">
                  <User className="h-5 w-5" />
                </div>
                <p className="mt-3 text-sm font-bold text-[#171816]">
                  Belum ada nasabah dipilih
                </p>
                <p className="mt-1 text-xs text-[#5E645F]">
                  Pilih nasabah di formulir sebelah kiri untuk melihat saldo
                  tersedia dan proyeksi sisa saldo.
                </p>
              </div>
            ) : (
              <div className="mt-5 space-y-4">
                {/* Deep Forest Pine Available Balance Card */}
                <div className="relative overflow-hidden rounded-2xl bg-[#0E3A2A] p-5 text-white">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-white/12 border border-white/15 px-2.5 py-0.5 text-[10px] font-semibold tracking-wider uppercase">
                      <Wallet className="h-3 w-3" />
                      Saldo Tersedia
                    </span>
                    <span className="font-mono tabular-nums text-xs font-semibold text-emerald-100/80">
                      {selectedNasabah.kode_nasabah || "-"}
                    </span>
                  </div>
                  <p className="mt-3 font-mono tabular-nums text-3xl font-bold tracking-tight">
                    {formatRupiah(saldoTersedia)}
                  </p>
                  <p className="mt-2 text-xs text-emerald-100/80">
                    {selectedNasabah.nama} (
                    <span className="font-mono">
                      @{selectedNasabah.username}
                    </span>
                    )
                  </p>
                </div>

                {/* Terracotta Deduction Projection Ledger */}
                <div className="rounded-xl border border-[#A84420]/25 bg-[#FBF0EC]/65 p-4 space-y-2.5">
                  <div className="flex items-center justify-between text-xs text-[#5E645F]">
                    <span>Saldo Sebelum Penarikan</span>
                    <span className="font-mono tabular-nums font-semibold text-[#171816]">
                      {formatRupiah(saldoTersedia)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-xs text-[#A84420]">
                    <span className="font-medium">Pemotongan Penarikan</span>
                    <span className="font-mono tabular-nums font-bold">
                      {nominalVal > 0 ? `-${formatRupiah(nominalVal)}` : "Rp0"}
                    </span>
                  </div>
                  <div className="border-t border-dashed border-[#A84420]/30 pt-2.5 flex items-center justify-between">
                    <span className="text-sm font-bold text-[#171816]">
                      Proyeksi Sisa Saldo
                    </span>
                    <span
                      className={`font-mono tabular-nums text-lg font-bold ${
                        exceedsBalance ? "text-[#A84420]" : "text-[#0E3A2A]"
                      }`}
                    >
                      {formatRupiah(sisaSaldo)}
                    </span>
                  </div>
                </div>

                {saldoTersedia < MIN_PENARIKAN ? (
                  <div className="flex items-start gap-2 rounded-xl border border-[#A84420]/30 bg-[#FBF0EC] px-3.5 py-2.5 text-xs font-medium text-[#A84420]">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#A84420]" />
                    <span>
                      Saldo nasabah saat ini kurang dari batas minimal penarikan
                      (Rp10.000).
                    </span>
                  </div>
                ) : !exceedsBalance && nominalVal >= MIN_PENARIKAN ? (
                  <div className="flex items-start gap-2 rounded-xl border border-[#C7DDD4] bg-[#E8F2EE] px-3.5 py-2.5 text-xs font-medium text-[#0E3A2A]">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#155E44]" />
                    <span>
                      Nominal valid dan siap dicairkan. Saldo diverifikasi ulang
                      secara atomik di server.
                    </span>
                  </div>
                ) : null}
              </div>
            )}
          </div>
        </div>
      </div>

      <ReceiptModal receipt={receipt} onClose={() => setReceipt(null)} />
    </div>
  );
}

export default function AdminTarikPage() {
  return (
    <AuthGuard allowedRole="admin">
      <AdminTarikContent />
    </AuthGuard>
  );
}

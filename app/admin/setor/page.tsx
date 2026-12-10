"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  collection,
  doc,
  getDocs,
  runTransaction,
} from "firebase/firestore";
import {
  ArrowDownToLine,
  CheckCircle2,
  Loader2,
  Package,
  Plus,
  Printer,
  RefreshCw,
  Search,
  ShoppingBasket,
  Trash2,
  User,
  Wallet,
} from "lucide-react";
import { AuthGuard, useAuth } from "@/components/AuthGuard";
import { ReceiptModal } from "@/components/ReceiptModal";
import { TableRowsSkeleton } from "@/components/Skeleton";
import { useToast } from "@/components/ToastProvider";
import { COLLECTIONS, db } from "@/lib/firebase";
import { getKategoriBadgeClass } from "@/lib/badges";
import {
  formatAngka,
  formatRupiah,
  generateNoTransaksi,
  roundDecimal,
} from "@/lib/format";
import type {
  DetailSetoran,
  JenisSampah,
  KeranjangSetorItem,
  Pengguna,
  ReceiptData,
  Setoran,
} from "@/types";

function AdminSetorContent() {
  const adminUser = useAuth();
  const toast = useToast();

  const [nasabahList, setNasabahList] = useState<Pengguna[]>([]);
  const [sampahList, setSampahList] = useState<JenisSampah[]>([]);
  const [loading, setLoading] = useState(true);

  const [nasabahSearch, setNasabahSearch] = useState("");
  const [selectedNasabahId, setSelectedNasabahId] = useState("");
  const [selectedSampahId, setSelectedSampahId] = useState("");
  const [jumlahInput, setJumlahInput] = useState("");
  const [catatan, setCatatan] = useState("");

  const [keranjang, setKeranjang] = useState<KeranjangSetorItem[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [receipt, setReceipt] = useState<ReceiptData | null>(null);

  const fetchData = useCallback(async () => {
    try {
      const [penggunaSnap, sampahSnap] = await Promise.all([
        getDocs(collection(db, COLLECTIONS.PENGGUNA)),
        getDocs(collection(db, COLLECTIONS.JENIS_SAMPAH)),
      ]);

      const nasabahData = penggunaSnap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<Pengguna, "id">) }))
        .filter((u) => u.role === "nasabah")
        .sort((a, b) =>
          (a.kode_nasabah ?? "").localeCompare(b.kode_nasabah ?? "")
        );

      const sampahData = sampahSnap.docs
        .map((d) => ({
          id: d.id,
          ...(d.data() as Omit<JenisSampah, "id">),
        }))
        .sort((a, b) => a.kode_sampah.localeCompare(b.kode_sampah));

      setNasabahList(nasabahData);
      setSampahList(sampahData);
    } catch (err) {
      console.error("Failed loading setor master data:", err);
      toast.error("Gagal memuat data nasabah dan jenis sampah.");
    } finally {
      setLoading(false);
    }
  }, [toast]);

  const handleRefresh = () => {
    setLoading(true);
    void fetchData();
  };

  useEffect(() => {
    let active = true;
    void Promise.resolve().then(() => {
      if (active) {
        void fetchData();
      }
    });
    return () => {
      active = false;
    };
  }, [fetchData]);

  const filteredNasabah = useMemo(() => {
    const q = nasabahSearch.trim().toLowerCase();
    if (!q) return nasabahList;
    return nasabahList.filter(
      (n) =>
        (n.kode_nasabah ?? "").toLowerCase().includes(q) ||
        n.nama.toLowerCase().includes(q) ||
        n.username.toLowerCase().includes(q)
    );
  }, [nasabahList, nasabahSearch]);

  const selectedNasabah = useMemo(
    () => nasabahList.find((n) => n.id === selectedNasabahId) ?? null,
    [nasabahList, selectedNasabahId]
  );

  const selectedSampah = useMemo(
    () => sampahList.find((s) => s.id === selectedSampahId) ?? null,
    [sampahList, selectedSampahId]
  );

  const previewSubtotal = useMemo(() => {
    if (!selectedSampah) return 0;
    const val = Number(jumlahInput);
    if (!Number.isFinite(val) || val <= 0) return 0;
    return Math.round(val * selectedSampah.harga_per_satuan);
  }, [selectedSampah, jumlahInput]);

  const cartSummary = useMemo(() => {
    const totalNilai = keranjang.reduce((acc, item) => acc + item.subtotal, 0);
    const totalBerat = roundDecimal(
      keranjang.reduce((acc, item) => acc + item.jumlah, 0),
      2
    );
    const totalKg = roundDecimal(
      keranjang
        .filter((i) => i.satuan === "kg")
        .reduce((acc, i) => acc + i.jumlah, 0),
      2
    );
    const totalLiter = roundDecimal(
      keranjang
        .filter((i) => i.satuan === "liter")
        .reduce((acc, i) => acc + i.jumlah, 0),
      2
    );
    const totalPcs = keranjang
      .filter((i) => i.satuan === "pcs")
      .reduce((acc, i) => acc + i.jumlah, 0);

    return { totalNilai, totalBerat, totalKg, totalLiter, totalPcs };
  }, [keranjang]);

  const estimasiSaldoAkhir =
    (selectedNasabah ? Number(selectedNasabah.saldo) || 0 : 0) +
    cartSummary.totalNilai;

  const handleAddToCart = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    if (!selectedSampah) {
      toast.error("Pilih jenis sampah terlebih dahulu!");
      return;
    }

    const parsedQty = Number(jumlahInput);
    if (!Number.isFinite(parsedQty) || parsedQty <= 0) {
      toast.error("Berat atau jumlah setor harus lebih dari 0!");
      return;
    }

    // BR-04: Validasi berat/jumlah sesuai satuan
    if (selectedSampah.satuan === "pcs") {
      if (!Number.isInteger(parsedQty) || parsedQty < 1) {
        toast.error(
          "Untuk satuan pcs, jumlah setor harus bilangan bulat minimal 1!"
        );
        return;
      }
    } else {
      if (parsedQty < 0.1) {
        toast.error(
          `Minimal setor untuk satuan ${selectedSampah.satuan} adalah 0.1 ${selectedSampah.satuan}!`
        );
        return;
      }
    }

    const cleanQty = roundDecimal(parsedQty, 2);

    setKeranjang((prev) => {
      const existingIdx = prev.findIndex(
        (item) => item.id_sampah === selectedSampah.id
      );

      if (existingIdx >= 0) {
        const updated = [...prev];
        const existing = updated[existingIdx];
        const newQty = roundDecimal(existing.jumlah + cleanQty, 2);
        updated[existingIdx] = {
          ...existing,
          jumlah: newQty,
          subtotal: Math.round(newQty * existing.harga_satuan),
        };
        return updated;
      }

      return [
        ...prev,
        {
          id_sampah: selectedSampah.id,
          kode_sampah: selectedSampah.kode_sampah,
          nama_sampah: selectedSampah.nama_sampah,
          kategori: selectedSampah.kategori,
          satuan: selectedSampah.satuan,
          harga_satuan: selectedSampah.harga_per_satuan,
          jumlah: cleanQty,
          subtotal: Math.round(cleanQty * selectedSampah.harga_per_satuan),
        },
      ];
    });

    toast.success(
      `${selectedSampah.nama_sampah} (${formatAngka(cleanQty)} ${selectedSampah.satuan}) ditambahkan ke daftar setoran.`
    );
    setJumlahInput("");
  };

  const handleRemoveCartItem = (idSampah: string) => {
    setKeranjang((prev) => prev.filter((item) => item.id_sampah !== idSampah));
  };

  const handleSaveTransaction = async () => {
    if (isSubmitting) return;

    if (!selectedNasabah) {
      toast.error("Silakan pilih nasabah terlebih dahulu!");
      return;
    }

    if (keranjang.length === 0) {
      toast.error("Daftar setoran masih kosong. Tambahkan minimal 1 item!");
      return;
    }

    setIsSubmitting(true);
    try {
      const now = new Date();
      const nowIso = now.toISOString();
      const noTransaksi = generateNoTransaksi("STR", now);

      const txResult = await runTransaction(db, async (transaction) => {
        const nasabahRef = doc(db, COLLECTIONS.PENGGUNA, selectedNasabah.id);
        const sampahRefs = keranjang.map((item) =>
          doc(db, COLLECTIONS.JENIS_SAMPAH, item.id_sampah)
        );

        const nasabahSnap = await transaction.get(nasabahRef);
        const sampahSnaps = await Promise.all(
          sampahRefs.map((ref) => transaction.get(ref))
        );

        if (!nasabahSnap.exists()) {
          throw new Error("Data nasabah tidak ditemukan di database!");
        }

        const nasabahData = nasabahSnap.data() as Omit<Pengguna, "id">;
        const saldoSebelum = Number(nasabahData.saldo) || 0;

        const validatedDetails: Array<{
          ref: ReturnType<typeof doc>;
          newStok: number;
          detailPayload: Omit<DetailSetoran, "id">;
        }> = [];

        let totalNilai = 0;
        let totalBerat = 0;

        const setoranRef = doc(collection(db, COLLECTIONS.SETORAN));

        for (let i = 0; i < keranjang.length; i++) {
          const cartItem = keranjang[i];
          const snap = sampahSnaps[i];
          if (!snap.exists()) {
            throw new Error(
              `Jenis sampah "${cartItem.nama_sampah}" sudah tidak tersedia di database!`
            );
          }

          const latestSampah = snap.data() as Omit<JenisSampah, "id">;
          const hargaSatuan =
            Number(latestSampah.harga_per_satuan) || cartItem.harga_satuan;
          const subtotal = Math.round(cartItem.jumlah * hargaSatuan);
          const currentStok = Number(latestSampah.stok) || 0;
          const newStok = roundDecimal(currentStok + cartItem.jumlah, 2);

          totalNilai += subtotal;
          totalBerat = roundDecimal(totalBerat + cartItem.jumlah, 2);

          validatedDetails.push({
            ref: sampahRefs[i],
            newStok,
            detailPayload: {
              id_setoran: setoranRef.id,
              no_transaksi: noTransaksi,
              tanggal: nowIso,
              id_nasabah: selectedNasabah.id,
              id_sampah: cartItem.id_sampah,
              kode_sampah: latestSampah.kode_sampah,
              nama_sampah: latestSampah.nama_sampah,
              kategori: latestSampah.kategori,
              satuan: latestSampah.satuan,
              jumlah: cartItem.jumlah,
              harga_satuan: hargaSatuan,
              subtotal,
            },
          });
        }

        const saldoSesudah = saldoSebelum + totalNilai;

        const setoranPayload: Omit<Setoran, "id"> = {
          no_transaksi: noTransaksi,
          tanggal: nowIso,
          id_nasabah: selectedNasabah.id,
          kode_nasabah: nasabahData.kode_nasabah ?? "",
          nama_nasabah: nasabahData.nama,
          id_admin: adminUser.id,
          nama_admin: adminUser.nama,
          total_berat: totalBerat,
          total_nilai: totalNilai,
          saldo_sebelum: saldoSebelum,
          saldo_sesudah: saldoSesudah,
          jumlah_item: validatedDetails.length,
          catatan: catatan.trim(),
        };

        transaction.set(setoranRef, setoranPayload);

        const createdDetails: DetailSetoran[] = [];
        for (const entry of validatedDetails) {
          const detailRef = doc(collection(db, COLLECTIONS.DETAIL_SETORAN));
          transaction.set(detailRef, entry.detailPayload);
          transaction.update(entry.ref, {
            stok: entry.newStok,
            updated_at: nowIso,
          });
          createdDetails.push({
            id: detailRef.id,
            ...entry.detailPayload,
          });
        }

        transaction.update(nasabahRef, {
          saldo: saldoSesudah,
          updated_at: nowIso,
        });

        return {
          setoran: { id: setoranRef.id, ...setoranPayload } as Setoran,
          items: createdDetails,
        };
      });

      toast.success(
        `Transaksi setor ${txResult.setoran.no_transaksi} berhasil disimpan!`
      );
      setReceipt({
        type: "setor",
        setoran: txResult.setoran,
        items: txResult.items,
      });
      setKeranjang([]);
      setCatatan("");
      setSelectedSampahId("");
      setJumlahInput("");
      await fetchData();
    } catch (err) {
      console.error("Setor transaction failed:", err);
      const msg =
        err instanceof Error
          ? err.message
          : "Gagal memproses transaksi setoran sampah.";
      toast.error(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 border-b border-[#E5E3DC] pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-semibold tracking-[0.16em] text-[#155E44] uppercase">
            Loket Layanan — Setor Sampah
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-[#171816]">
            Transaksi Setor Sampah Multi-Item
          </h1>
          <p className="mt-1 text-sm text-[#5E645F]">
            Pilih nasabah, catat beberapa jenis sampah sekaligus, lalu simpan
            atomik &amp; cetak struk bukti setor.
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
          <span>Segarkan Data</span>
        </button>
      </div>

      {/* Main 2-Panel Layout */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
        {/* Left Panel: Nasabah & Waste Item Input */}
        <div className="lg:col-span-5 space-y-5">
          {/* Step 1: Select Nasabah */}
          <div className="rounded-2xl border border-[#E5E3DC] bg-white p-5 shadow-[0_1px_3px_rgba(14,58,42,0.04)]">
            <div className="flex items-center gap-2.5 pb-3.5 border-b border-[#EFECE4]">
              <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#E8F2EE] font-mono text-xs font-bold text-[#0E3A2A]">
                1
              </div>
              <div>
                <h2 className="text-sm font-bold text-[#171816]">
                  Pilih Nasabah Penyetor
                </h2>
                <p className="text-xs text-[#5E645F]">
                  Cari berdasarkan kode, nama, atau username
                </p>
              </div>
            </div>

            <div className="mt-4 space-y-3">
              <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#5E645F]" />
                <input
                  type="text"
                  value={nasabahSearch}
                  onChange={(e) => setNasabahSearch(e.target.value)}
                  placeholder="Filter nama / kode nasabah..."
                  className="w-full rounded-xl border border-[#DDD9CE] bg-white py-2 pr-3 pl-9 text-xs text-[#171816] placeholder:text-[#5E645F]/60 focus:border-[#155E44] focus:outline-none focus:ring-3 focus:ring-[#155E44]/15"
                />
              </div>

              <select
                aria-label="Pilih nasabah"
                value={selectedNasabahId}
                onChange={(e) => setSelectedNasabahId(e.target.value)}
                disabled={loading || isSubmitting}
                className="w-full rounded-xl border border-[#DDD9CE] bg-white px-3.5 py-2.5 text-sm font-medium text-[#171816] focus:border-[#155E44] focus:outline-none focus:ring-3 focus:ring-[#155E44]/15 disabled:opacity-60"
              >
                <option value="">
                  {loading
                    ? "Memuat daftar nasabah..."
                    : "-- Pilih Nasabah Terdaftar --"}
                </option>
                {filteredNasabah.map((n) => (
                  <option key={n.id} value={n.id}>
                    {n.kode_nasabah ? `[${n.kode_nasabah}] ` : ""}
                    {n.nama} (@{n.username})
                  </option>
                ))}
              </select>

              {selectedNasabah && (
                <div className="flex items-center justify-between gap-3 rounded-xl border border-[#C7DDD4] bg-[#E8F2EE] p-3.5">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#0E3A2A] text-white">
                      <User className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-[#171816]">
                        {selectedNasabah.nama}
                      </p>
                      <p className="font-mono tabular-nums text-[11px] text-[#0E3A2A]">
                        {selectedNasabah.kode_nasabah || "-"} • @
                        {selectedNasabah.username}
                      </p>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <span className="inline-flex items-center gap-1 rounded-lg border border-[#C7DDD4] bg-white px-2.5 py-1 font-mono tabular-nums text-xs font-bold text-[#0E3A2A]">
                      <Wallet className="h-3.5 w-3.5 text-[#155E44]" />
                      {formatRupiah(selectedNasabah.saldo)}
                    </span>
                    <p className="mt-0.5 text-[10px] font-medium text-[#0E3A2A]/80">
                      Saldo Terkini
                    </p>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Step 2: Add Waste Items */}
          <div className="rounded-2xl border border-[#E5E3DC] bg-white p-5 shadow-[0_1px_3px_rgba(14,58,42,0.04)]">
            <div className="flex items-center gap-2.5 pb-3.5 border-b border-[#EFECE4]">
              <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#E8F2EE] font-mono text-xs font-bold text-[#0E3A2A]">
                2
              </div>
              <div>
                <h2 className="text-sm font-bold text-[#171816]">
                  Input Item Sampah Disetor
                </h2>
                <p className="text-xs text-[#5E645F]">
                  Item yang sama diakumulasi otomatis di lembar rekap
                </p>
              </div>
            </div>

            <form onSubmit={handleAddToCart} className="mt-4 space-y-4">
              <div>
                <label
                  htmlFor="select_sampah"
                  className="mb-1.5 block text-xs font-semibold text-[#171816]"
                >
                  Pilih Jenis Sampah <span className="text-[#A84420]">*</span>
                </label>
                <select
                  id="select_sampah"
                  value={selectedSampahId}
                  onChange={(e) => {
                    setSelectedSampahId(e.target.value);
                    setJumlahInput("");
                  }}
                  disabled={loading || isSubmitting}
                  className="w-full rounded-xl border border-[#DDD9CE] bg-white px-3.5 py-2.5 text-sm font-medium text-[#171816] focus:border-[#155E44] focus:outline-none focus:ring-3 focus:ring-[#155E44]/15 disabled:opacity-60"
                >
                  <option value="">
                    {loading
                      ? "Memuat jenis sampah..."
                      : "-- Pilih Jenis Sampah --"}
                  </option>
                  {sampahList.map((s) => (
                    <option key={s.id} value={s.id}>
                      [{s.kode_sampah}] {s.nama_sampah} —{" "}
                      {formatRupiah(s.harga_per_satuan)}/{s.satuan} (Stok:{" "}
                      {formatAngka(s.stok)} {s.satuan})
                    </option>
                  ))}
                </select>
              </div>

              {selectedSampah && (
                <div className="grid grid-cols-3 gap-2 rounded-xl border border-[#E5E3DC] bg-[#F6F5F0] p-3 text-center">
                  <div>
                    <p className="text-[10px] font-semibold text-[#5E645F] uppercase">
                      Harga Satuan
                    </p>
                    <p className="mt-0.5 font-mono tabular-nums text-xs font-bold text-[#0E3A2A]">
                      {formatRupiah(selectedSampah.harga_per_satuan)}/
                      {selectedSampah.satuan}
                    </p>
                  </div>
                  <div className="border-x border-[#E5E3DC]">
                    <p className="text-[10px] font-semibold text-[#5E645F] uppercase">
                      Kategori
                    </p>
                    <span
                      className={`mt-0.5 inline-block rounded-full border px-2 py-0.5 text-[10px] font-semibold ${getKategoriBadgeClass(
                        selectedSampah.kategori
                      )}`}
                    >
                      {selectedSampah.kategori}
                    </span>
                  </div>
                  <div>
                    <p className="text-[10px] font-semibold text-[#5E645F] uppercase">
                      Stok Gudang
                    </p>
                    <p className="mt-0.5 font-mono tabular-nums text-xs font-semibold text-[#171816]">
                      {formatAngka(selectedSampah.stok)}{" "}
                      {selectedSampah.satuan}
                    </p>
                  </div>
                </div>
              )}

              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label
                    htmlFor="jumlah_setor"
                    className="text-xs font-semibold text-[#171816]"
                  >
                    Berat / Jumlah Setor{" "}
                    {selectedSampah ? `(${selectedSampah.satuan})` : ""}{" "}
                    <span className="text-[#A84420]">*</span>
                  </label>
                  {previewSubtotal > 0 && (
                    <span className="font-mono tabular-nums text-xs font-bold text-[#0E3A2A]">
                      Subtotal: {formatRupiah(previewSubtotal)}
                    </span>
                  )}
                </div>
                <input
                  id="jumlah_setor"
                  type="number"
                  step={selectedSampah?.satuan === "pcs" ? "1" : "0.1"}
                  min={selectedSampah?.satuan === "pcs" ? "1" : "0.1"}
                  value={jumlahInput}
                  onChange={(e) => setJumlahInput(e.target.value)}
                  disabled={!selectedSampah || isSubmitting}
                  placeholder={
                    selectedSampah
                      ? selectedSampah.satuan === "pcs"
                        ? "Bilangan bulat minimal 1 pcs"
                        : `Minimal 0.1 ${selectedSampah.satuan}`
                      : "Pilih jenis sampah dahulu"
                  }
                  className="w-full rounded-xl border border-[#DDD9CE] bg-white px-3.5 py-2.5 font-mono tabular-nums text-sm text-[#171816] placeholder:font-sans placeholder:text-[#5E645F]/60 focus:border-[#155E44] focus:outline-none focus:ring-3 focus:ring-[#155E44]/15 disabled:cursor-not-allowed disabled:bg-[#F6F5F0] disabled:opacity-60"
                />
                {selectedSampah && (
                  <p className="mt-1 text-[11px] text-[#5E645F]">
                    {selectedSampah.satuan === "pcs"
                      ? "Wajib bilangan bulat minimal 1 pcs."
                      : `Minimal 0.1 ${selectedSampah.satuan} (mendukung desimal).`}
                  </p>
                )}
              </div>

              <button
                type="submit"
                disabled={!selectedSampah || isSubmitting}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-[#C7DDD4] bg-[#E8F2EE] px-4 py-2.5 text-sm font-semibold text-[#0E3A2A] transition-colors hover:bg-[#D7EAE2] disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
              >
                <Plus className="h-4 w-4" />
                <span>Tambah ke Daftar Setoran</span>
              </button>
            </form>
          </div>
        </div>

        {/* Right Panel: Cashier Ledger Summary */}
        <div className="lg:col-span-7 rounded-2xl border border-[#E5E3DC] bg-white shadow-[0_1px_3px_rgba(14,58,42,0.04)] overflow-hidden">
          <div className="flex items-center justify-between border-b border-[#E5E3DC] px-5 py-4">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#E8F2EE] text-[#0E3A2A]">
                <ShoppingBasket className="h-4 w-4" />
              </div>
              <div>
                <h2 className="text-base font-bold text-[#171816]">
                  Lembar Rekap Setoran
                </h2>
                <p className="text-xs text-[#5E645F]">
                  Periksa seluruh item sebelum transaksi disimpan ke buku besar
                </p>
              </div>
            </div>

            {keranjang.length > 0 && (
              <span className="rounded-full bg-[#E8F2EE] px-3 py-1 font-mono tabular-nums text-xs font-bold text-[#0E3A2A]">
                {keranjang.length} item
              </span>
            )}
          </div>

          {loading ? (
            <TableRowsSkeleton rows={4} cols={4} />
          ) : keranjang.length === 0 ? (
            <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-[#E5E3DC] bg-[#F6F5F0] text-[#5E645F]">
                <Package className="h-6 w-6" />
              </div>
              <p className="mt-3 text-sm font-bold text-[#171816]">
                Keranjang setoran masih kosong
              </p>
              <p className="mt-1 max-w-xs text-xs text-[#5E645F]">
                Pilih jenis sampah dan masukkan berat/jumlah di panel kiri untuk
                menambahkan item ke rekap kasir.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-[#E5E3DC] bg-[#F6F5F0] text-xs font-semibold tracking-wider text-[#5E645F] uppercase">
                    <th className="px-4 py-3">Jenis Sampah</th>
                    <th className="px-4 py-3 text-right">Harga</th>
                    <th className="px-4 py-3 text-right">Jumlah</th>
                    <th className="px-4 py-3 text-right">Subtotal</th>
                    <th className="px-4 py-3 text-right">Hapus</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFECE4]">
                  {keranjang.map((item) => (
                    <tr key={item.id_sampah} className="hover:bg-[#FAFAF7]">
                      <td className="px-4 py-3">
                        <span className="inline-block rounded border border-[#E5E3DC] bg-[#F6F5F0] px-1.5 py-0.5 font-mono tabular-nums text-[10px] font-semibold text-[#5E645F]">
                          {item.kode_sampah}
                        </span>
                        <p className="mt-0.5 font-semibold text-[#171816]">
                          {item.nama_sampah}
                        </p>
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-xs text-[#5E645F] whitespace-nowrap">
                        {formatRupiah(item.harga_satuan)}/{item.satuan}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums font-semibold text-[#171816] whitespace-nowrap">
                        {formatAngka(item.jumlah)} {item.satuan}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums font-bold text-[#0E3A2A] whitespace-nowrap">
                        {formatRupiah(item.subtotal)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          disabled={isSubmitting}
                          onClick={() => handleRemoveCartItem(item.id_sampah)}
                          aria-label={`Hapus ${item.nama_sampah}`}
                          className="rounded-lg p-1.5 text-[#A84420] transition-colors hover:bg-[#FBF0EC] disabled:opacity-50 cursor-pointer"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Cashier Summary Box */}
          <div className="border-t border-[#E5E3DC] bg-[#F6F5F0]/75 p-5 space-y-4">
            <div>
              <label
                htmlFor="catatan_setor"
                className="mb-1.5 block text-xs font-semibold text-[#5E645F]"
              >
                Catatan Setoran (Opsional)
              </label>
              <input
                id="catatan_setor"
                type="text"
                value={catatan}
                onChange={(e) => setCatatan(e.target.value)}
                disabled={isSubmitting}
                placeholder="Contoh: Sampah sudah terpilah bersih"
                className="w-full rounded-xl border border-[#DDD9CE] bg-white px-3.5 py-2 text-sm text-[#171816] placeholder:text-[#5E645F]/60 focus:border-[#155E44] focus:outline-none focus:ring-3 focus:ring-[#155E44]/15 disabled:opacity-60"
              />
            </div>

            <div className="rounded-xl border border-[#E5E3DC] bg-white p-4 space-y-2.5">
              <div className="flex items-center justify-between text-xs text-[#5E645F]">
                <span>Total Volume Disetor</span>
                <span className="font-mono tabular-nums font-semibold text-[#171816]">
                  {cartSummary.totalKg > 0 &&
                    `${formatAngka(cartSummary.totalKg)} kg`}
                  {cartSummary.totalKg > 0 &&
                    (cartSummary.totalLiter > 0 || cartSummary.totalPcs > 0) &&
                    " + "}
                  {cartSummary.totalLiter > 0 &&
                    `${formatAngka(cartSummary.totalLiter)} liter`}
                  {cartSummary.totalLiter > 0 &&
                    cartSummary.totalPcs > 0 &&
                    " + "}
                  {cartSummary.totalPcs > 0 &&
                    `${formatAngka(cartSummary.totalPcs, 0)} pcs`}
                  {keranjang.length === 0 && "0"}
                </span>
              </div>

              <div className="flex items-center justify-between text-sm">
                <span className="font-semibold text-[#171816]">
                  Total Nilai Setoran
                </span>
                <span className="font-mono tabular-nums text-lg font-bold text-[#155E44]">
                  +{formatRupiah(cartSummary.totalNilai)}
                </span>
              </div>

              <div className="border-t border-dashed border-[#DDD9CE] pt-2.5 space-y-1.5">
                <div className="flex items-center justify-between text-xs text-[#5E645F]">
                  <span>Saldo Sebelumnya</span>
                  <span className="font-mono tabular-nums font-semibold text-[#171816]">
                    {selectedNasabah
                      ? formatRupiah(selectedNasabah.saldo)
                      : "-"}
                  </span>
                </div>
                <div className="flex items-center justify-between text-sm font-bold text-[#171816]">
                  <span className="flex items-center gap-1.5">
                    <CheckCircle2 className="h-4 w-4 text-[#155E44]" />
                    Estimasi Saldo Akhir Nasabah
                  </span>
                  <span className="font-mono tabular-nums text-base font-bold text-[#0E3A2A]">
                    {selectedNasabah ? formatRupiah(estimasiSaldoAkhir) : "-"}
                  </span>
                </div>
              </div>
            </div>

            <button
              type="button"
              disabled={
                isSubmitting || !selectedNasabah || keranjang.length === 0
              }
              onClick={() => void handleSaveTransaction()}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#155E44] px-5 py-3.5 text-sm font-semibold tracking-wide text-white transition-colors hover:bg-[#104935] active:scale-[0.995] disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>MEMPROSES TRANSAKSI...</span>
                </>
              ) : (
                <>
                  <ArrowDownToLine className="h-4 w-4" />
                  <span>SIMPAN &amp; CETAK STRUK</span>
                  <Printer className="h-4 w-4" />
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      <ReceiptModal receipt={receipt} onClose={() => setReceipt(null)} />
    </div>
  );
}

export default function AdminSetorPage() {
  return (
    <AuthGuard allowedRole="admin">
      <AdminSetorContent />
    </AuthGuard>
  );
}

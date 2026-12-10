"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { collection, getDocs, query, where } from "firebase/firestore";
import {
  ArrowDownToLine,
  ArrowRight,
  ArrowUpFromLine,
  BarChart3,
  Package,
  Receipt,
  RefreshCw,
  Scale,
  TrendingUp,
  Users,
  Wallet,
} from "lucide-react";
import { AuthGuard, useAuth } from "@/components/AuthGuard";
import { CardListSkeleton, StatCardSkeleton } from "@/components/Skeleton";
import { ReceiptModal } from "@/components/ReceiptModal";
import { useToast } from "@/components/ToastProvider";
import { COLLECTIONS, db } from "@/lib/firebase";
import {
  formatAngka,
  formatRupiah,
  formatTanggalWaktu,
  toDate,
} from "@/lib/format";
import type {
  CombinedTransaksi,
  DetailSetoran,
  JenisSampah,
  Penarikan,
  Pengguna,
  ReceiptData,
  Setoran,
} from "@/types";

interface DashboardMetrics {
  totalNasabah: number;
  totalSaldoNasabah: number;
  totalJenisSampah: number;
  totalStokKg: number;
  totalStokPcs: number;
  totalStokLiter: number;
  totalNilaiSetoran: number;
  jumlahSetoran: number;
  totalPenarikan: number;
  jumlahPenarikan: number;
}

function AdminDashboardContent() {
  const user = useAuth();
  const toast = useToast();

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [metrics, setMetrics] = useState<DashboardMetrics>({
    totalNasabah: 0,
    totalSaldoNasabah: 0,
    totalJenisSampah: 0,
    totalStokKg: 0,
    totalStokPcs: 0,
    totalStokLiter: 0,
    totalNilaiSetoran: 0,
    jumlahSetoran: 0,
    totalPenarikan: 0,
    jumlahPenarikan: 0,
  });
  const [recentTransactions, setRecentTransactions] = useState<
    CombinedTransaksi[]
  >([]);
  const [activeReceipt, setActiveReceipt] = useState<ReceiptData | null>(null);
  const [loadingReceiptId, setLoadingReceiptId] = useState<string | null>(null);

  const loadDashboard = useCallback(async () => {
    try {
      const [penggunaSnap, sampahSnap, setoranSnap, penarikanSnap] =
        await Promise.all([
          getDocs(collection(db, COLLECTIONS.PENGGUNA)),
          getDocs(collection(db, COLLECTIONS.JENIS_SAMPAH)),
          getDocs(collection(db, COLLECTIONS.SETORAN)),
          getDocs(collection(db, COLLECTIONS.PENARIKAN)),
        ]);

      const nasabahList = penggunaSnap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<Pengguna, "id">) }))
        .filter((p) => p.role === "nasabah");

      const sampahList = sampahSnap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<JenisSampah, "id">),
      }));

      const setoranList = setoranSnap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<Setoran, "id">),
      }));

      const penarikanList = penarikanSnap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<Penarikan, "id">),
      }));

      const totalStokKg = sampahList
        .filter((s) => s.satuan === "kg")
        .reduce((acc, s) => acc + (Number(s.stok) || 0), 0);
      const totalStokPcs = sampahList
        .filter((s) => s.satuan === "pcs")
        .reduce((acc, s) => acc + (Number(s.stok) || 0), 0);
      const totalStokLiter = sampahList
        .filter((s) => s.satuan === "liter")
        .reduce((acc, s) => acc + (Number(s.stok) || 0), 0);

      const totalSaldoNasabah = nasabahList.reduce(
        (acc, n) => acc + (Number(n.saldo) || 0),
        0
      );
      const totalNilaiSetoran = setoranList.reduce(
        (acc, s) => acc + (Number(s.total_nilai) || 0),
        0
      );
      const totalPenarikan = penarikanList.reduce(
        (acc, p) => acc + (Number(p.nominal) || 0),
        0
      );

      setMetrics({
        totalNasabah: nasabahList.length,
        totalSaldoNasabah,
        totalJenisSampah: sampahList.length,
        totalStokKg,
        totalStokPcs,
        totalStokLiter,
        totalNilaiSetoran,
        jumlahSetoran: setoranList.length,
        totalPenarikan,
        jumlahPenarikan: penarikanList.length,
      });

      const combined: CombinedTransaksi[] = [
        ...setoranList.map((s) => ({
          id: s.id,
          no_transaksi: s.no_transaksi,
          tanggal: s.tanggal,
          jenis: "setor" as const,
          id_nasabah: s.id_nasabah,
          kode_nasabah: s.kode_nasabah,
          nama_nasabah: s.nama_nasabah,
          nama_admin: s.nama_admin,
          nominal: Number(s.total_nilai) || 0,
          total_berat: Number(s.total_berat) || 0,
          jumlah_item: Number(s.jumlah_item) || 0,
          catatan: s.catatan,
          rawSetoran: s,
        })),
        ...penarikanList.map((p) => ({
          id: p.id,
          no_transaksi: p.no_transaksi,
          tanggal: p.tanggal,
          jenis: "tarik" as const,
          id_nasabah: p.id_nasabah,
          kode_nasabah: p.kode_nasabah,
          nama_nasabah: p.nama_nasabah,
          nama_admin: p.nama_admin,
          nominal: Number(p.nominal) || 0,
          catatan: p.catatan,
          rawPenarikan: p,
        })),
      ];

      combined.sort(
        (a, b) => toDate(b.tanggal).getTime() - toDate(a.tanggal).getTime()
      );
      setRecentTransactions(combined.slice(0, 5));
    } catch (err) {
      console.error("Failed loading dashboard:", err);
      toast.error("Gagal memuat data dasbor dari Firestore.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [toast]);

  const handleManualRefresh = () => {
    setRefreshing(true);
    void loadDashboard();
  };

  useEffect(() => {
    let active = true;
    void Promise.resolve().then(() => {
      if (active) {
        void loadDashboard();
      }
    });
    return () => {
      active = false;
    };
  }, [loadDashboard]);

  const handleOpenReceipt = async (tx: CombinedTransaksi) => {
    if (tx.jenis === "tarik" && tx.rawPenarikan) {
      setActiveReceipt({ type: "tarik", penarikan: tx.rawPenarikan });
      return;
    }

    if (tx.jenis === "setor" && tx.rawSetoran) {
      setLoadingReceiptId(tx.id);
      try {
        const detailSnap = await getDocs(
          query(
            collection(db, COLLECTIONS.DETAIL_SETORAN),
            where("id_setoran", "==", tx.id)
          )
        );
        const items = detailSnap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<DetailSetoran, "id">),
        }));
        setActiveReceipt({
          type: "setor",
          setoran: tx.rawSetoran,
          items,
        });
      } catch (err) {
        console.error("Failed loading detail_setoran:", err);
        toast.error("Gagal memuat rincian item setoran.");
      } finally {
        setLoadingReceiptId(null);
      }
    }
  };

  return (
    <div className="space-y-6">
      {/* Editorial Page Header */}
      <div className="flex flex-col gap-3 border-b border-[#E5E3DC] pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-semibold tracking-[0.16em] text-[#155E44] uppercase">
            Ringkasan Operasional
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-[#171816]">
            Selamat Datang, {user.nama}
          </h1>
          <p className="mt-1 text-sm text-[#5E645F]">
            Pantau statistik tabungan nasabah, stok sampah gudang, dan aktivitas
            transaksi terkini.
          </p>
        </div>

        <button
          type="button"
          onClick={handleManualRefresh}
          disabled={refreshing || loading}
          className="inline-flex items-center self-start sm:self-auto gap-2 rounded-xl border border-[#E5E3DC] bg-white px-4 py-2.5 text-xs font-semibold text-[#171816] shadow-[0_1px_3px_rgba(14,58,42,0.04)] transition-colors hover:bg-[#FAFAF7] disabled:opacity-50 cursor-pointer"
        >
          <RefreshCw
            className={`h-3.5 w-3.5 text-[#5E645F] ${refreshing ? "animate-spin" : ""}`}
          />
          <span>Muat Ulang Data</span>
        </button>
      </div>

      {/* 4 Main KPI Cards */}
      {loading ? (
        <StatCardSkeleton count={4} />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {/* Card 1: Total Nasabah Aktif */}
          <div className="rounded-2xl border border-[#E5E3DC] bg-white p-5 shadow-[0_1px_3px_rgba(14,58,42,0.04)]">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs font-medium text-[#5E645F]">
                  Total Nasabah Aktif
                </p>
                <p className="mt-2 font-mono tabular-nums text-2xl font-bold text-[#171816]">
                  {formatAngka(metrics.totalNasabah, 0)}{" "}
                  <span className="font-sans text-xs font-medium text-[#5E645F]">
                    akun
                  </span>
                </p>
                <p className="mt-1.5 text-xs text-[#5E645F]">
                  Saldo:{" "}
                  <span className="font-mono tabular-nums font-semibold text-[#0E3A2A]">
                    {formatRupiah(metrics.totalSaldoNasabah)}
                  </span>
                </p>
              </div>
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#E8F2EE] text-[#0E3A2A]">
                <Users className="h-5 w-5" />
              </div>
            </div>
          </div>

          {/* Card 2: Total Jenis Sampah & Stok */}
          <div className="rounded-2xl border border-[#E5E3DC] bg-white p-5 shadow-[0_1px_3px_rgba(14,58,42,0.04)]">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs font-medium text-[#5E645F]">
                  Jenis Sampah &amp; Stok Gudang
                </p>
                <p className="mt-2 font-mono tabular-nums text-2xl font-bold text-[#171816]">
                  {formatAngka(metrics.totalStokKg)}{" "}
                  <span className="font-sans text-xs font-medium text-[#5E645F]">
                    kg
                  </span>
                </p>
                <p className="mt-1.5 font-mono tabular-nums text-xs text-[#5E645F]">
                  <span className="font-semibold text-[#171816]">
                    {metrics.totalJenisSampah} jenis
                  </span>
                  {metrics.totalStokPcs > 0 &&
                    ` • ${formatAngka(metrics.totalStokPcs, 0)} pcs`}
                  {metrics.totalStokLiter > 0 &&
                    ` • ${formatAngka(metrics.totalStokLiter)} L`}
                </p>
              </div>
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#E8F2EE] text-[#0E3A2A]">
                <Scale className="h-5 w-5" />
              </div>
            </div>
          </div>

          {/* Card 3: Total Nilai Setoran */}
          <div className="rounded-2xl border border-[#E5E3DC] bg-white p-5 shadow-[0_1px_3px_rgba(14,58,42,0.04)]">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs font-medium text-[#5E645F]">
                  Total Nilai Setoran Sampah
                </p>
                <p className="mt-2 font-mono tabular-nums text-2xl font-bold text-[#0E3A2A]">
                  {formatRupiah(metrics.totalNilaiSetoran)}
                </p>
                <p className="mt-1.5 text-xs text-[#5E645F]">
                  Dari{" "}
                  <span className="font-mono tabular-nums font-semibold text-[#171816]">
                    {metrics.jumlahSetoran}
                  </span>{" "}
                  transaksi setoran
                </p>
              </div>
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#E8F2EE] text-[#155E44]">
                <TrendingUp className="h-5 w-5" />
              </div>
            </div>
          </div>

          {/* Card 4: Total Penarikan Saldo */}
          <div className="rounded-2xl border border-[#E5E3DC] bg-white p-5 shadow-[0_1px_3px_rgba(14,58,42,0.04)]">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs font-medium text-[#5E645F]">
                  Total Penarikan Saldo
                </p>
                <p className="mt-2 font-mono tabular-nums text-2xl font-bold text-[#A84420]">
                  {formatRupiah(metrics.totalPenarikan)}
                </p>
                <p className="mt-1.5 text-xs text-[#5E645F]">
                  Dari{" "}
                  <span className="font-mono tabular-nums font-semibold text-[#171816]">
                    {metrics.jumlahPenarikan}
                  </span>{" "}
                  transaksi penarikan
                </p>
              </div>
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FBF0EC] text-[#A84420]">
                <Wallet className="h-5 w-5" />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Quick Actions & 5 Recent Transactions */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Quick Actions Panel */}
        <div className="lg:col-span-5">
          <div className="rounded-2xl border border-[#E5E3DC] bg-white p-5 shadow-[0_1px_3px_rgba(14,58,42,0.04)]">
            <h2 className="text-base font-bold text-[#171816]">
              Pintasan Cepat Loket
            </h2>
            <p className="mt-0.5 text-xs text-[#5E645F]">
              Akses langsung layanan utama transaksi harian bank sampah.
            </p>

            <div className="mt-4 space-y-3">
              <Link
                href="/admin/setor"
                className="group flex items-center justify-between gap-4 rounded-xl bg-[#155E44] p-4 text-white transition-colors hover:bg-[#104935]"
              >
                <div className="flex items-center gap-3.5">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/12 border border-white/15">
                    <ArrowDownToLine className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold">
                      Transaksi Setor Sampah
                    </p>
                    <p className="mt-0.5 text-xs text-emerald-100/80">
                      Input multi-item &amp; tambah saldo nasabah
                    </p>
                  </div>
                </div>
                <ArrowRight className="h-4 w-4 shrink-0 transition-transform group-hover:translate-x-1" />
              </Link>

              <Link
                href="/admin/tarik"
                className="group flex items-center justify-between gap-4 rounded-xl bg-[#A84420] p-4 text-white transition-colors hover:bg-[#8C3618]"
              >
                <div className="flex items-center gap-3.5">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/12 border border-white/15">
                    <ArrowUpFromLine className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold">
                      Transaksi Penarikan Saldo
                    </p>
                    <p className="mt-0.5 text-xs text-orange-100/85">
                      Proses pencairan tabungan tunai nasabah
                    </p>
                  </div>
                </div>
                <ArrowRight className="h-4 w-4 shrink-0 transition-transform group-hover:translate-x-1" />
              </Link>
            </div>

            <div className="mt-5 grid grid-cols-3 gap-2.5 border-t border-[#E5E3DC] pt-4">
              <Link
                href="/admin/sampah"
                className="flex flex-col items-center gap-1.5 rounded-xl border border-[#E5E3DC] bg-[#F6F5F0]/70 p-3 text-center transition-colors hover:border-[#155E44]/40 hover:bg-[#E8F2EE]/60"
              >
                <Package className="h-4 w-4 text-[#0E3A2A]" />
                <span className="text-xs font-semibold text-[#171816]">
                  Jenis Sampah
                </span>
              </Link>
              <Link
                href="/admin/nasabah"
                className="flex flex-col items-center gap-1.5 rounded-xl border border-[#E5E3DC] bg-[#F6F5F0]/70 p-3 text-center transition-colors hover:border-[#155E44]/40 hover:bg-[#E8F2EE]/60"
              >
                <Users className="h-4 w-4 text-[#0E3A2A]" />
                <span className="text-xs font-semibold text-[#171816]">
                  Data Nasabah
                </span>
              </Link>
              <Link
                href="/admin/laporan"
                className="flex flex-col items-center gap-1.5 rounded-xl border border-[#E5E3DC] bg-[#F6F5F0]/70 p-3 text-center transition-colors hover:border-[#155E44]/40 hover:bg-[#E8F2EE]/60"
              >
                <BarChart3 className="h-4 w-4 text-[#0E3A2A]" />
                <span className="text-xs font-semibold text-[#171816]">
                  Laporan
                </span>
              </Link>
            </div>
          </div>
        </div>

        {/* 5 Recent Transactions Ledger */}
        <div className="lg:col-span-7">
          <div className="rounded-2xl border border-[#E5E3DC] bg-white p-5 shadow-[0_1px_3px_rgba(14,58,42,0.04)] h-full flex flex-col">
            <div className="flex items-center justify-between gap-2 pb-4 border-b border-[#EFECE4]">
              <div>
                <h2 className="text-base font-bold text-[#171816]">
                  5 Transaksi Terbaru
                </h2>
                <p className="mt-0.5 text-xs text-[#5E645F]">
                  Catatan setoran sampah &amp; penarikan saldo terakhir
                </p>
              </div>
              <Link
                href="/admin/laporan"
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#155E44] hover:text-[#104935]"
              >
                <span>Lihat Laporan</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            <div className="mt-4 flex-1">
              {loading ? (
                <CardListSkeleton count={5} />
              ) : recentTransactions.length === 0 ? (
                <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-[#DDD9CE] bg-[#F6F5F0]/70 px-6 py-10 text-center">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-white border border-[#E5E3DC] text-[#5E645F]">
                    <Receipt className="h-5 w-5" />
                  </div>
                  <p className="mt-3 text-sm font-semibold text-[#171816]">
                    Belum ada transaksi tercatat
                  </p>
                  <p className="mt-1 max-w-xs text-xs text-[#5E645F]">
                    Transaksi setoran sampah dan penarikan saldo yang baru
                    dibuat akan otomatis tampil di sini.
                  </p>
                  <Link
                    href="/admin/setor"
                    className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-[#155E44] px-4 py-2 text-xs font-semibold text-white hover:bg-[#104935]"
                  >
                    <ArrowDownToLine className="h-3.5 w-3.5" />
                    <span>Catat Setoran Pertama</span>
                  </Link>
                </div>
              ) : (
                <div className="divide-y divide-[#EFECE4] rounded-xl border border-[#EFECE4] overflow-hidden">
                  {recentTransactions.map((tx) => {
                    const isSetor = tx.jenis === "setor";
                    return (
                      <div
                        key={`${tx.jenis}-${tx.id}`}
                        className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between bg-white px-4 py-3.5 transition-colors hover:bg-[#FAFAF7]"
                      >
                        <div className="flex items-start gap-3 min-w-0">
                          <div
                            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                              isSetor
                                ? "bg-[#E8F2EE] text-[#0E3A2A]"
                                : "bg-[#FBF0EC] text-[#A84420]"
                            }`}
                          >
                            {isSetor ? (
                              <ArrowDownToLine className="h-4 w-4" />
                            ) : (
                              <ArrowUpFromLine className="h-4 w-4" />
                            )}
                          </div>
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="truncate text-sm font-semibold text-[#171816]">
                                {tx.nama_nasabah}
                              </span>
                              <span
                                className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                                  isSetor
                                    ? "bg-[#E8F2EE] text-[#0E3A2A]"
                                    : "bg-[#FBF0EC] text-[#A84420]"
                                }`}
                              >
                                {isSetor ? "Setor Sampah" : "Penarikan Saldo"}
                              </span>
                            </div>
                            <p className="mt-0.5 text-xs text-[#5E645F]">
                              <span className="font-mono tabular-nums font-medium text-[#171816]">
                                {tx.no_transaksi}
                              </span>{" "}
                              •{" "}
                              <span className="font-mono tabular-nums text-[11px]">
                                {formatTanggalWaktu(tx.tanggal)}
                              </span>
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center justify-between sm:justify-end gap-3 pl-12 sm:pl-0">
                          <span
                            className={`font-mono tabular-nums text-sm font-bold ${
                              isSetor ? "text-[#0E3A2A]" : "text-[#A84420]"
                            }`}
                          >
                            {isSetor ? "+" : "-"}
                            {formatRupiah(tx.nominal)}
                          </span>
                          <button
                            type="button"
                            disabled={loadingReceiptId === tx.id}
                            onClick={() => void handleOpenReceipt(tx)}
                            className="inline-flex items-center gap-1 rounded-lg border border-[#E5E3DC] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#171816] transition-colors hover:border-[#155E44]/40 hover:bg-[#E8F2EE] hover:text-[#0E3A2A] disabled:opacity-50 cursor-pointer"
                          >
                            <Receipt className="h-3.5 w-3.5" />
                            <span>
                              {loadingReceiptId === tx.id ? "..." : "Struk"}
                            </span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      <ReceiptModal
        receipt={activeReceipt}
        onClose={() => setActiveReceipt(null)}
      />
    </div>
  );
}

export default function AdminDashboardPage() {
  return (
    <AuthGuard allowedRole="admin">
      <AdminDashboardContent />
    </AuthGuard>
  );
}

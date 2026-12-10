"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { collection, getDocs, query, where } from "firebase/firestore";
import {
  ArrowDownToLine,
  ArrowLeft,
  ArrowUpFromLine,
  Calendar,
  History,
  Receipt,
  RefreshCw,
} from "lucide-react";
import { AuthGuard, useAuth } from "@/components/AuthGuard";
import { ReceiptModal } from "@/components/ReceiptModal";
import { TableRowsSkeleton } from "@/components/Skeleton";
import { useToast } from "@/components/ToastProvider";
import { COLLECTIONS, db } from "@/lib/firebase";
import {
  formatAngka,
  formatRupiah,
  formatTanggalWaktu,
  getDaysAgoDateInput,
  getTodayDateInput,
  isWithinDateRange,
  toDate,
} from "@/lib/format";
import type {
  CombinedTransaksi,
  DetailSetoran,
  Penarikan,
  ReceiptData,
  Setoran,
} from "@/types";

type FilterJenis = "Semua" | "setor" | "tarik";

function NasabahRiwayatContent() {
  const user = useAuth();
  const toast = useToast();

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [setoranList, setSetoranList] = useState<Setoran[]>([]);
  const [detailList, setDetailList] = useState<DetailSetoran[]>([]);
  const [penarikanList, setPenarikanList] = useState<Penarikan[]>([]);

  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [filterJenis, setFilterJenis] = useState<FilterJenis>("Semua");

  const [activeReceipt, setActiveReceipt] = useState<ReceiptData | null>(null);

  const fetchHistory = useCallback(async () => {
    try {
      const [setoranSnap, detailSnap, penarikanSnap] = await Promise.all([
        getDocs(
          query(
            collection(db, COLLECTIONS.SETORAN),
            where("id_nasabah", "==", user.id)
          )
        ),
        getDocs(
          query(
            collection(db, COLLECTIONS.DETAIL_SETORAN),
            where("id_nasabah", "==", user.id)
          )
        ),
        getDocs(
          query(
            collection(db, COLLECTIONS.PENARIKAN),
            where("id_nasabah", "==", user.id)
          )
        ),
      ]);

      setSetoranList(
        setoranSnap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<Setoran, "id">),
        }))
      );
      setDetailList(
        detailSnap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<DetailSetoran, "id">),
        }))
      );
      setPenarikanList(
        penarikanSnap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<Penarikan, "id">),
        }))
      );
    } catch (err) {
      console.error("Failed loading nasabah history:", err);
      toast.error("Gagal memuat riwayat transaksi Anda.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [user.id, toast]);

  const handleManualRefresh = () => {
    setRefreshing(true);
    void fetchHistory();
  };

  useEffect(() => {
    let active = true;
    void Promise.resolve().then(() => {
      if (active) {
        void fetchHistory();
      }
    });
    return () => {
      active = false;
    };
  }, [fetchHistory]);

  const filteredTransactions = useMemo(() => {
    const rows: CombinedTransaksi[] = [];

    if (filterJenis === "Semua" || filterJenis === "setor") {
      for (const s of setoranList) {
        if (!isWithinDateRange(s.tanggal, startDate, endDate)) continue;
        rows.push({
          id: s.id,
          no_transaksi: s.no_transaksi,
          tanggal: s.tanggal,
          jenis: "setor",
          id_nasabah: s.id_nasabah,
          kode_nasabah: s.kode_nasabah,
          nama_nasabah: s.nama_nasabah,
          nama_admin: s.nama_admin,
          nominal: Number(s.total_nilai) || 0,
          total_berat: Number(s.total_berat) || 0,
          jumlah_item: Number(s.jumlah_item) || 0,
          catatan: s.catatan,
          rawSetoran: s,
        });
      }
    }

    if (filterJenis === "Semua" || filterJenis === "tarik") {
      for (const p of penarikanList) {
        if (!isWithinDateRange(p.tanggal, startDate, endDate)) continue;
        rows.push({
          id: p.id,
          no_transaksi: p.no_transaksi,
          tanggal: p.tanggal,
          jenis: "tarik",
          id_nasabah: p.id_nasabah,
          kode_nasabah: p.kode_nasabah,
          nama_nasabah: p.nama_nasabah,
          nama_admin: p.nama_admin,
          nominal: Number(p.nominal) || 0,
          catatan: p.catatan,
          rawPenarikan: p,
        });
      }
    }

    rows.sort(
      (a, b) => toDate(b.tanggal).getTime() - toDate(a.tanggal).getTime()
    );
    return rows;
  }, [setoranList, penarikanList, startDate, endDate, filterJenis]);

  const handleViewReceipt = (tx: CombinedTransaksi) => {
    if (tx.jenis === "tarik" && tx.rawPenarikan) {
      setActiveReceipt({ type: "tarik", penarikan: tx.rawPenarikan });
      return;
    }

    if (tx.jenis === "setor" && tx.rawSetoran) {
      const items = detailList.filter((d) => d.id_setoran === tx.id);
      setActiveReceipt({
        type: "setor",
        setoran: tx.rawSetoran,
        items,
      });
    }
  };

  const applyPreset = (preset: "all" | "today" | "30d") => {
    if (preset === "all") {
      setStartDate("");
      setEndDate("");
    } else if (preset === "today") {
      const today = getTodayDateInput();
      setStartDate(today);
      setEndDate(today);
    } else {
      setStartDate(getDaysAgoDateInput(29));
      setEndDate(getTodayDateInput());
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 border-b border-[#E5E3DC] pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <Link
            href="/nasabah"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#155E44] hover:text-[#104935]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Kembali ke Dasbor &amp; Katalog</span>
          </Link>
          <h1 className="mt-1.5 text-2xl font-bold tracking-tight text-[#171816]">
            Riwayat Transaksi Saya
          </h1>
          <p className="mt-1 text-sm text-[#5E645F]">
            Mutasi setoran sampah &amp; penarikan saldo milik{" "}
            <span className="font-semibold text-[#171816]">{user.nama}</span>.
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
          <span>Muat Ulang</span>
        </button>
      </div>

      {/* Filter Bar */}
      <div className="rounded-2xl border border-[#E5E3DC] bg-white p-4 sm:p-5 shadow-[0_1px_3px_rgba(14,58,42,0.04)] space-y-4">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-12 items-end">
          <div className="md:col-span-3">
            <label
              htmlFor="nasabah_start_date"
              className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-[#171816]"
            >
              <Calendar className="h-3.5 w-3.5 text-[#155E44]" />
              <span>Tanggal Awal</span>
            </label>
            <input
              id="nasabah_start_date"
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-full rounded-xl border border-[#DDD9CE] bg-white px-3 py-2 font-mono text-sm text-[#171816] focus:border-[#155E44] focus:outline-none focus:ring-3 focus:ring-[#155E44]/15"
            />
          </div>

          <div className="md:col-span-3">
            <label
              htmlFor="nasabah_end_date"
              className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-[#171816]"
            >
              <Calendar className="h-3.5 w-3.5 text-[#155E44]" />
              <span>Tanggal Akhir</span>
            </label>
            <input
              id="nasabah_end_date"
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="w-full rounded-xl border border-[#DDD9CE] bg-white px-3 py-2 font-mono text-sm text-[#171816] focus:border-[#155E44] focus:outline-none focus:ring-3 focus:ring-[#155E44]/15"
            />
          </div>

          <div className="md:col-span-6">
            <p className="mb-1.5 text-xs font-semibold text-[#171816]">
              Jenis Transaksi
            </p>
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { value: "Semua", label: "Semua" },
                  { value: "setor", label: "Setor Sampah" },
                  { value: "tarik", label: "Penarikan Saldo" },
                ] as const
              ).map((opt) => {
                const active = filterJenis === opt.value;
                const activeClass =
                  opt.value === "tarik"
                    ? "bg-[#A84420] text-white"
                    : "bg-[#0E3A2A] text-white";
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setFilterJenis(opt.value)}
                    className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition-all cursor-pointer ${
                      active
                        ? activeClass
                        : "border border-[#E5E3DC] bg-[#F6F5F0] text-[#5E645F] hover:bg-[#ECEAE3] hover:text-[#171816]"
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 border-t border-[#EFECE4] pt-3">
          <span className="text-[11px] font-semibold text-[#5E645F]">
            Pintasan Waktu:
          </span>
          {(
            [
              { key: "all", label: "Semua Waktu" },
              { key: "today", label: "Hari Ini" },
              { key: "30d", label: "30 Hari Terakhir" },
            ] as const
          ).map((p) => (
            <button
              key={p.key}
              type="button"
              onClick={() => applyPreset(p.key)}
              className="rounded-lg border border-[#E5E3DC] bg-[#F6F5F0] px-2.5 py-1 text-[11px] font-semibold text-[#171816] transition-colors hover:border-[#155E44]/40 hover:bg-[#E8F2EE] hover:text-[#0E3A2A] cursor-pointer"
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      {/* History Ledger Card */}
      <div className="rounded-2xl border border-[#E5E3DC] bg-white shadow-[0_1px_3px_rgba(14,58,42,0.04)] overflow-hidden">
        <div className="flex items-center justify-between border-b border-[#E5E3DC] px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#E8F2EE] text-[#0E3A2A]">
              <History className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-[#171816]">
                Mutasi Transaksi Pribadi
              </h2>
              <p className="text-xs text-[#5E645F]">
                Klik &ldquo;Lihat Struk&rdquo; untuk melihat rincian &amp; cetak
                ulang bukti transaksi
              </p>
            </div>
          </div>
          <span className="rounded-full border border-[#E5E3DC] bg-[#F6F5F0] px-2.5 py-0.5 font-mono tabular-nums text-xs font-semibold text-[#5E645F]">
            {filteredTransactions.length} trx
          </span>
        </div>

        {loading ? (
          <TableRowsSkeleton rows={5} cols={5} />
        ) : filteredTransactions.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#E5E3DC] bg-[#F6F5F0] text-[#5E645F]">
              <Receipt className="h-5 w-5" />
            </div>
            <p className="mt-3 text-sm font-bold text-[#171816]">
              Belum ada transaksi ditemukan
            </p>
            <p className="mt-1 max-w-xs text-xs text-[#5E645F]">
              {startDate || endDate || filterJenis !== "Semua"
                ? "Coba ubah filter tanggal atau klik 'Semua Waktu'."
                : "Setiap transaksi setoran sampah maupun penarikan saldo Anda akan tampil otomatis di sini."}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-[#E5E3DC] bg-[#F6F5F0] text-xs font-semibold tracking-wider text-[#5E645F] uppercase">
                  <th className="px-4 py-3">No. Transaksi</th>
                  <th className="px-4 py-3">Tanggal &amp; Jam</th>
                  <th className="px-4 py-3">Jenis &amp; Ringkasan</th>
                  <th className="px-4 py-3 text-right">Nominal</th>
                  <th className="px-4 py-3 text-right">Saldo Akhir</th>
                  <th className="px-4 py-3 text-right">Struk</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFECE4]">
                {filteredTransactions.map((tx) => {
                  const isSetor = tx.jenis === "setor";
                  const saldoAkhir = isSetor
                    ? tx.rawSetoran?.saldo_sesudah ?? 0
                    : tx.rawPenarikan?.saldo_sesudah ?? 0;

                  return (
                    <tr
                      key={`${tx.jenis}-${tx.id}`}
                      className="hover:bg-[#FAFAF7]"
                    >
                      <td className="px-4 py-3.5 whitespace-nowrap font-mono tabular-nums text-xs font-semibold text-[#171816]">
                        {tx.no_transaksi}
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap font-mono tabular-nums text-xs text-[#5E645F]">
                        {formatTanggalWaktu(tx.tanggal)}
                      </td>
                      <td className="px-4 py-3.5">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                            isSetor
                              ? "bg-[#E8F2EE] text-[#0E3A2A]"
                              : "bg-[#FBF0EC] text-[#A84420]"
                          }`}
                        >
                          {isSetor ? (
                            <ArrowDownToLine className="h-3 w-3" />
                          ) : (
                            <ArrowUpFromLine className="h-3 w-3" />
                          )}
                          {isSetor ? "Setor Sampah" : "Penarikan Saldo"}
                        </span>
                        <p className="mt-1 text-xs text-[#5E645F]">
                          {isSetor ? (
                            <>
                              <span className="font-mono tabular-nums">
                                {tx.jumlah_item ?? 0}
                              </span>{" "}
                              jenis sampah (
                              <span className="font-mono tabular-nums">
                                {formatAngka(tx.total_berat ?? 0)}
                              </span>{" "}
                              unit)
                            </>
                          ) : (
                            tx.catatan || "Penarikan saldo tunai"
                          )}
                        </p>
                      </td>
                      <td className="px-4 py-3.5 text-right whitespace-nowrap">
                        <span
                          className={`font-mono tabular-nums font-bold ${
                            isSetor ? "text-[#0E3A2A]" : "text-[#A84420]"
                          }`}
                        >
                          {isSetor ? "+" : "-"}
                          {formatRupiah(tx.nominal)}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-right whitespace-nowrap font-mono tabular-nums text-xs font-semibold text-[#171816]">
                        {formatRupiah(saldoAkhir)}
                      </td>
                      <td className="px-4 py-3.5 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => handleViewReceipt(tx)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E3DC] bg-white px-3 py-1.5 text-xs font-semibold text-[#171816] transition-colors hover:border-[#155E44]/40 hover:bg-[#E8F2EE] hover:text-[#0E3A2A] cursor-pointer"
                        >
                          <Receipt className="h-3.5 w-3.5" />
                          <span>Lihat Struk</span>
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <ReceiptModal
        receipt={activeReceipt}
        onClose={() => setActiveReceipt(null)}
      />
    </div>
  );
}

export default function NasabahRiwayatPage() {
  return (
    <AuthGuard allowedRole="nasabah">
      <NasabahRiwayatContent />
    </AuthGuard>
  );
}

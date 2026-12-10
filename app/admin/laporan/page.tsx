"use client";

import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { collection, getDocs } from "firebase/firestore";
import {
  ArrowDownToLine,
  ArrowUpFromLine,
  Award,
  BarChart3,
  Calendar,
  FileText,
  Receipt,
  RefreshCw,
  Scale,
  TrendingUp,
  Wallet,
} from "lucide-react";
import { AuthGuard } from "@/components/AuthGuard";
import { ReceiptModal } from "@/components/ReceiptModal";
import { StatCardSkeleton, TableRowsSkeleton } from "@/components/Skeleton";
import { useToast } from "@/components/ToastProvider";
import { COLLECTIONS, db } from "@/lib/firebase";
import { getKategoriBadgeClass } from "@/lib/badges";
import {
  formatAngka,
  formatRupiah,
  formatTanggalWaktu,
  getDaysAgoDateInput,
  getTodayDateInput,
  isWithinDateRange,
  roundDecimal,
  toDate,
} from "@/lib/format";
import type {
  CombinedTransaksi,
  DetailSetoran,
  KategoriSampah,
  Penarikan,
  ReceiptData,
  SatuanSampah,
  Setoran,
} from "@/types";

type FilterJenis = "Semua" | "setor" | "tarik";

interface WasteRankingRow {
  key: string;
  kode_sampah: string;
  nama_sampah: string;
  kategori: KategoriSampah;
  satuan: SatuanSampah;
  totalJumlah: number;
  totalNilai: number;
  frekuensi: number;
}

function AdminLaporanContent() {
  const toast = useToast();

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [setoranList, setSetoranList] = useState<Setoran[]>([]);
  const [detailList, setDetailList] = useState<DetailSetoran[]>([]);
  const [penarikanList, setPenarikanList] = useState<Penarikan[]>([]);

  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [filterJenis, setFilterJenis] = useState<FilterJenis>("Semua");
  const dateInitializedRef = useRef(false);

  const [activeReceipt, setActiveReceipt] = useState<ReceiptData | null>(null);

  const fetchReportsData = useCallback(async () => {
    try {
      const [setoranSnap, detailSnap, penarikanSnap] = await Promise.all([
        getDocs(collection(db, COLLECTIONS.SETORAN)),
        getDocs(collection(db, COLLECTIONS.DETAIL_SETORAN)),
        getDocs(collection(db, COLLECTIONS.PENARIKAN)),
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

      if (!dateInitializedRef.current) {
        dateInitializedRef.current = true;
        const today = getTodayDateInput();
        setStartDate(today);
        setEndDate(today);
      }
    } catch (err) {
      console.error("Failed loading laporan data:", err);
      toast.error("Gagal memuat data laporan dari Firestore.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [toast]);

  const handleManualRefresh = () => {
    setRefreshing(true);
    void fetchReportsData();
  };

  useEffect(() => {
    let active = true;
    void Promise.resolve().then(() => {
      if (active) {
        void fetchReportsData();
      }
    });
    return () => {
      active = false;
    };
  }, [fetchReportsData]);

  const filteredSetoran = useMemo(
    () =>
      setoranList.filter((s) =>
        isWithinDateRange(s.tanggal, startDate, endDate)
      ),
    [setoranList, startDate, endDate]
  );

  const filteredDetails = useMemo(() => {
    const validSetoranIds = new Set(filteredSetoran.map((s) => s.id));
    return detailList.filter(
      (d) =>
        validSetoranIds.has(d.id_setoran) ||
        isWithinDateRange(d.tanggal, startDate, endDate)
    );
  }, [detailList, filteredSetoran, startDate, endDate]);

  const filteredPenarikan = useMemo(
    () =>
      penarikanList.filter((p) =>
        isWithinDateRange(p.tanggal, startDate, endDate)
      ),
    [penarikanList, startDate, endDate]
  );

  const combinedTransactions = useMemo(() => {
    const rows: CombinedTransaksi[] = [];

    if (filterJenis === "Semua" || filterJenis === "setor") {
      for (const s of filteredSetoran) {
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
      for (const p of filteredPenarikan) {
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
  }, [filteredSetoran, filteredPenarikan, filterJenis]);

  const kpi = useMemo(() => {
    const totalKg = roundDecimal(
      filteredDetails
        .filter((d) => d.satuan === "kg")
        .reduce((acc, d) => acc + (Number(d.jumlah) || 0), 0),
      2
    );
    const totalLiter = roundDecimal(
      filteredDetails
        .filter((d) => d.satuan === "liter")
        .reduce((acc, d) => acc + (Number(d.jumlah) || 0), 0),
      2
    );
    const totalPcs = filteredDetails
      .filter((d) => d.satuan === "pcs")
      .reduce((acc, d) => acc + (Number(d.jumlah) || 0), 0);

    const totalNilaiSetoran = filteredSetoran.reduce(
      (acc, s) => acc + (Number(s.total_nilai) || 0),
      0
    );
    const totalPenarikan = filteredPenarikan.reduce(
      (acc, p) => acc + (Number(p.nominal) || 0),
      0
    );

    return {
      totalKg,
      totalLiter,
      totalPcs,
      totalNilaiSetoran,
      totalPenarikan,
      jumlahTransaksi: combinedTransactions.length,
      jumlahSetor: filteredSetoran.length,
      jumlahTarik: filteredPenarikan.length,
    };
  }, [
    filteredDetails,
    filteredSetoran,
    filteredPenarikan,
    combinedTransactions.length,
  ]);

  const wasteRanking = useMemo<WasteRankingRow[]>(() => {
    const map = new Map<string, WasteRankingRow>();

    for (const d of filteredDetails) {
      const key = d.kode_sampah || d.id_sampah || d.nama_sampah;
      const existing = map.get(key);
      if (existing) {
        existing.totalJumlah = roundDecimal(
          existing.totalJumlah + (Number(d.jumlah) || 0),
          2
        );
        existing.totalNilai += Number(d.subtotal) || 0;
        existing.frekuensi += 1;
      } else {
        map.set(key, {
          key,
          kode_sampah: d.kode_sampah,
          nama_sampah: d.nama_sampah,
          kategori: d.kategori,
          satuan: d.satuan,
          totalJumlah: roundDecimal(Number(d.jumlah) || 0, 2),
          totalNilai: Number(d.subtotal) || 0,
          frekuensi: 1,
        });
      }
    }

    return Array.from(map.values()).sort((a, b) => {
      if (b.totalJumlah !== a.totalJumlah) {
        return b.totalJumlah - a.totalJumlah;
      }
      return b.totalNilai - a.totalNilai;
    });
  }, [filteredDetails]);

  const handleOpenDetail = (tx: CombinedTransaksi) => {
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

  const applyPreset = (preset: "today" | "7d" | "30d" | "all") => {
    if (preset === "today") {
      const today = getTodayDateInput();
      setStartDate(today);
      setEndDate(today);
    } else if (preset === "7d") {
      setStartDate(getDaysAgoDateInput(6));
      setEndDate(getTodayDateInput());
    } else if (preset === "30d") {
      setStartDate(getDaysAgoDateInput(29));
      setEndDate(getTodayDateInput());
    } else {
      setStartDate("");
      setEndDate("");
    }
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col gap-3 border-b border-[#E5E3DC] pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-semibold tracking-[0.16em] text-[#155E44] uppercase">
            Analitik &amp; Pelaporan
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-[#171816]">
            Laporan &amp; Analitik Bank Sampah
          </h1>
          <p className="mt-1 text-sm text-[#5E645F]">
            Pantau volume sampah terkumpul, rekapitulasi setoran &amp;
            penarikan, serta riwayat transaksi per periode.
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

      {/* Unified Filter Bar Card */}
      <div className="rounded-2xl border border-[#E5E3DC] bg-white p-4 sm:p-5 shadow-[0_1px_3px_rgba(14,58,42,0.04)] space-y-4">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-12 items-end">
          <div className="md:col-span-3">
            <label
              htmlFor="laporan_start_date"
              className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-[#171816]"
            >
              <Calendar className="h-3.5 w-3.5 text-[#155E44]" />
              <span>Tanggal Awal</span>
            </label>
            <input
              id="laporan_start_date"
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-full rounded-xl border border-[#DDD9CE] bg-white px-3 py-2 font-mono text-sm text-[#171816] focus:border-[#155E44] focus:outline-none focus:ring-3 focus:ring-[#155E44]/15"
            />
          </div>

          <div className="md:col-span-3">
            <label
              htmlFor="laporan_end_date"
              className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-[#171816]"
            >
              <Calendar className="h-3.5 w-3.5 text-[#155E44]" />
              <span>Tanggal Akhir</span>
            </label>
            <input
              id="laporan_end_date"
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
            Pintasan Periode:
          </span>
          {(
            [
              { key: "today", label: "Hari Ini" },
              { key: "7d", label: "7 Hari Terakhir" },
              { key: "30d", label: "30 Hari Terakhir" },
              { key: "all", label: "Semua Periode" },
            ] as const
          ).map((preset) => (
            <button
              key={preset.key}
              type="button"
              onClick={() => applyPreset(preset.key)}
              className="rounded-lg border border-[#E5E3DC] bg-[#F6F5F0] px-2.5 py-1 text-[11px] font-semibold text-[#171816] transition-colors hover:border-[#155E44]/40 hover:bg-[#E8F2EE] hover:text-[#0E3A2A] cursor-pointer"
            >
              {preset.label}
            </button>
          ))}
        </div>
      </div>

      {/* 4 KPI Summary Cards */}
      {loading ? (
        <StatCardSkeleton count={4} />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <div className="rounded-2xl border border-[#E5E3DC] bg-white p-5 shadow-[0_1px_3px_rgba(14,58,42,0.04)]">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-medium text-[#5E645F]">
                  Total Berat Sampah Terkumpul
                </p>
                <p className="mt-2 font-mono tabular-nums text-2xl font-bold text-[#171816]">
                  {formatAngka(kpi.totalKg)}{" "}
                  <span className="font-sans text-xs font-medium text-[#5E645F]">
                    kg
                  </span>
                </p>
                <p className="mt-1.5 font-mono tabular-nums text-xs text-[#5E645F]">
                  {kpi.totalLiter > 0 || kpi.totalPcs > 0
                    ? `${
                        kpi.totalLiter > 0
                          ? `${formatAngka(kpi.totalLiter)} L`
                          : ""
                      }${
                        kpi.totalLiter > 0 && kpi.totalPcs > 0 ? " • " : ""
                      }${
                        kpi.totalPcs > 0
                          ? `${formatAngka(kpi.totalPcs, 0)} pcs`
                          : ""
                      }`
                    : "Pada periode terpilih"}
                </p>
              </div>
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#E8F2EE] text-[#0E3A2A]">
                <Scale className="h-5 w-5" />
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-[#E5E3DC] bg-white p-5 shadow-[0_1px_3px_rgba(14,58,42,0.04)]">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-medium text-[#5E645F]">
                  Total Nilai Setoran
                </p>
                <p className="mt-2 font-mono tabular-nums text-2xl font-bold text-[#0E3A2A]">
                  {formatRupiah(kpi.totalNilaiSetoran)}
                </p>
                <p className="mt-1.5 text-xs text-[#5E645F]">
                  <span className="font-mono tabular-nums font-semibold text-[#171816]">
                    {kpi.jumlahSetor}
                  </span>{" "}
                  transaksi setor sampah
                </p>
              </div>
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#E8F2EE] text-[#155E44]">
                <TrendingUp className="h-5 w-5" />
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-[#E5E3DC] bg-white p-5 shadow-[0_1px_3px_rgba(14,58,42,0.04)]">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-medium text-[#5E645F]">
                  Total Penarikan Saldo
                </p>
                <p className="mt-2 font-mono tabular-nums text-2xl font-bold text-[#A84420]">
                  {formatRupiah(kpi.totalPenarikan)}
                </p>
                <p className="mt-1.5 text-xs text-[#5E645F]">
                  <span className="font-mono tabular-nums font-semibold text-[#171816]">
                    {kpi.jumlahTarik}
                  </span>{" "}
                  transaksi penarikan tunai
                </p>
              </div>
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FBF0EC] text-[#A84420]">
                <Wallet className="h-5 w-5" />
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-[#E5E3DC] bg-white p-5 shadow-[0_1px_3px_rgba(14,58,42,0.04)]">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-medium text-[#5E645F]">
                  Jumlah Transaksi Berhasil
                </p>
                <p className="mt-2 font-mono tabular-nums text-2xl font-bold text-[#171816]">
                  {formatAngka(kpi.jumlahTransaksi, 0)}{" "}
                  <span className="font-sans text-xs font-medium text-[#5E645F]">
                    trx
                  </span>
                </p>
                <p className="mt-1.5 text-xs text-[#5E645F]">
                  Sesuai filter periode &amp; jenis
                </p>
              </div>
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#F6F5F0] border border-[#E5E3DC] text-[#171816]">
                <BarChart3 className="h-5 w-5" />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 2 Side-by-Side Tables */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12 items-start">
        {/* Table 1: Top Deposited Waste Ranking */}
        <div className="xl:col-span-5 rounded-2xl border border-[#E5E3DC] bg-white shadow-[0_1px_3px_rgba(14,58,42,0.04)] overflow-hidden">
          <div className="flex items-center gap-2.5 border-b border-[#E5E3DC] px-5 py-4">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#E8F2EE] text-[#0E3A2A]">
              <Award className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-[#171816]">
                Peringkat Jenis Sampah Terbanyak
              </h2>
              <p className="text-xs text-[#5E645F]">
                Diurutkan dari volume terbanyak disetor
              </p>
            </div>
          </div>

          {loading ? (
            <TableRowsSkeleton rows={5} cols={3} />
          ) : wasteRanking.length === 0 ? (
            <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#E5E3DC] bg-[#F6F5F0] text-[#5E645F]">
                <Award className="h-5 w-5" />
              </div>
              <p className="mt-3 text-sm font-bold text-[#171816]">
                Belum ada setoran pada periode ini
              </p>
              <p className="mt-1 text-xs text-[#5E645F]">
                Ubah rentang tanggal atau klik &ldquo;Semua Periode&rdquo;.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-[#E5E3DC] bg-[#F6F5F0] text-xs font-semibold tracking-wider text-[#5E645F] uppercase">
                    <th className="px-4 py-3">#</th>
                    <th className="px-4 py-3">Jenis Sampah</th>
                    <th className="px-4 py-3 text-right">Volume</th>
                    <th className="px-4 py-3 text-right">Total Nilai</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFECE4]">
                  {wasteRanking.map((row, index) => (
                    <tr key={row.key} className="hover:bg-[#FAFAF7]">
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex h-6 w-6 items-center justify-center rounded-full font-mono tabular-nums text-xs font-bold ${
                            index === 0
                              ? "bg-[#0E3A2A] text-white"
                              : index === 1
                                ? "bg-[#E8F2EE] text-[#0E3A2A]"
                                : "bg-[#F6F5F0] text-[#5E645F]"
                          }`}
                        >
                          {index + 1}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-semibold text-[#171816]">
                          {row.nama_sampah}
                        </p>
                        <div className="mt-1 flex items-center gap-1.5">
                          <span className="font-mono tabular-nums text-[10px] font-semibold text-[#5E645F]">
                            {row.kode_sampah}
                          </span>
                          <span
                            className={`inline-block rounded-full border px-2 py-0.5 text-[10px] font-medium ${getKategoriBadgeClass(
                              row.kategori
                            )}`}
                          >
                            {row.kategori}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <span className="font-mono tabular-nums font-bold text-[#171816]">
                          {formatAngka(row.totalJumlah)} {row.satuan}
                        </span>
                        <p className="font-mono text-[10px] text-[#5E645F]">
                          {row.frekuensi}× setor
                        </p>
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums font-semibold text-[#0E3A2A] whitespace-nowrap">
                        {formatRupiah(row.totalNilai)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Table 2: Complete Transaction History */}
        <div className="xl:col-span-7 rounded-2xl border border-[#E5E3DC] bg-white shadow-[0_1px_3px_rgba(14,58,42,0.04)] overflow-hidden">
          <div className="flex items-center justify-between border-b border-[#E5E3DC] px-5 py-4">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#E5E3DC] bg-[#F6F5F0] text-[#171816]">
                <FileText className="h-4 w-4" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-[#171816]">
                  Riwayat Transaksi Lengkap
                </h2>
                <p className="text-xs text-[#5E645F]">
                  Klik tombol Detail untuk membuka struk &amp; rincian item
                </p>
              </div>
            </div>
            <span className="rounded-full border border-[#E5E3DC] bg-[#F6F5F0] px-2.5 py-0.5 font-mono tabular-nums text-xs font-semibold text-[#5E645F]">
              {combinedTransactions.length} baris
            </span>
          </div>

          {loading ? (
            <TableRowsSkeleton rows={5} cols={5} />
          ) : combinedTransactions.length === 0 ? (
            <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#E5E3DC] bg-[#F6F5F0] text-[#5E645F]">
                <Receipt className="h-5 w-5" />
              </div>
              <p className="mt-3 text-sm font-bold text-[#171816]">
                Tidak ada transaksi pada periode ini
              </p>
              <p className="mt-1 max-w-xs text-xs text-[#5E645F]">
                Sesuaikan Tanggal Awal/Akhir atau pilih &ldquo;Semua
                Periode&rdquo;.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-[#E5E3DC] bg-[#F6F5F0] text-xs font-semibold tracking-wider text-[#5E645F] uppercase">
                    <th className="px-4 py-3">No. Transaksi &amp; Waktu</th>
                    <th className="px-4 py-3">Jenis</th>
                    <th className="px-4 py-3">Nasabah &amp; Petugas</th>
                    <th className="px-4 py-3 text-right">Nominal</th>
                    <th className="px-4 py-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFECE4]">
                  {combinedTransactions.map((tx) => {
                    const isSetor = tx.jenis === "setor";
                    return (
                      <tr
                        key={`${tx.jenis}-${tx.id}`}
                        className="hover:bg-[#FAFAF7]"
                      >
                        <td className="px-4 py-3.5 whitespace-nowrap">
                          <p className="font-mono tabular-nums text-xs font-semibold text-[#171816]">
                            {tx.no_transaksi}
                          </p>
                          <p className="mt-0.5 font-mono tabular-nums text-[11px] text-[#5E645F]">
                            {formatTanggalWaktu(tx.tanggal)}
                          </p>
                        </td>
                        <td className="px-4 py-3.5 whitespace-nowrap">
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
                        </td>
                        <td className="px-4 py-3.5">
                          <p className="font-semibold text-[#171816]">
                            {tx.nama_nasabah}
                          </p>
                          <p className="text-[11px] text-[#5E645F]">
                            Petugas: {tx.nama_admin}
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
                        <td className="px-4 py-3.5 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => handleOpenDetail(tx)}
                            className="inline-flex items-center gap-1 rounded-lg border border-[#E5E3DC] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#171816] transition-colors hover:border-[#155E44]/40 hover:bg-[#E8F2EE] hover:text-[#0E3A2A] cursor-pointer"
                          >
                            <Receipt className="h-3.5 w-3.5" />
                            <span>Detail</span>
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
      </div>

      <ReceiptModal
        receipt={activeReceipt}
        onClose={() => setActiveReceipt(null)}
      />
    </div>
  );
}

export default function AdminLaporanPage() {
  return (
    <AuthGuard allowedRole="admin">
      <AdminLaporanContent />
    </AuthGuard>
  );
}

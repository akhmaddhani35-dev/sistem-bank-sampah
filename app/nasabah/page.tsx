"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  where,
} from "firebase/firestore";
import {
  ArrowDownToLine,
  ArrowRight,
  ArrowUpFromLine,
  History,
  Leaf,
  Package,
  PackageOpen,
  RefreshCw,
  Scale,
  Search,
  Wallet,
} from "lucide-react";
import { AuthGuard, useAuth } from "@/components/AuthGuard";
import { TableRowsSkeleton } from "@/components/Skeleton";
import { useToast } from "@/components/ToastProvider";
import { COLLECTIONS, db } from "@/lib/firebase";
import { getKategoriBadgeClass, getKategoriDotClass } from "@/lib/badges";
import { formatAngka, formatRupiah, roundDecimal } from "@/lib/format";
import {
  KATEGORI_LIST,
  type DetailSetoran,
  type JenisSampah,
  type KategoriSampah,
  type Penarikan,
  type Pengguna,
  type Setoran,
} from "@/types";

interface NasabahSummary {
  saldoTerkini: number;
  kodeNasabah: string;
  totalKg: number;
  totalLiter: number;
  totalPcs: number;
  totalNilaiSetoran: number;
  jumlahSetoran: number;
  totalPenarikan: number;
  jumlahPenarikan: number;
}

function NasabahPortalContent() {
  const user = useAuth();
  const toast = useToast();

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [summary, setSummary] = useState<NasabahSummary>({
    saldoTerkini: 0,
    kodeNasabah: user.kode_nasabah ?? "",
    totalKg: 0,
    totalLiter: 0,
    totalPcs: 0,
    totalNilaiSetoran: 0,
    jumlahSetoran: 0,
    totalPenarikan: 0,
    jumlahPenarikan: 0,
  });

  const [katalog, setKatalog] = useState<JenisSampah[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedKategori, setSelectedKategori] = useState<
    "Semua" | KategoriSampah
  >("Semua");

  const fetchPortalData = useCallback(async () => {
    try {
      const [
        userSnap,
        setoranSnap,
        detailSnap,
        penarikanSnap,
        sampahSnap,
      ] = await Promise.all([
        getDoc(doc(db, COLLECTIONS.PENGGUNA, user.id)),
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
        getDocs(collection(db, COLLECTIONS.JENIS_SAMPAH)),
      ]);

      const latestUser = userSnap.exists()
        ? (userSnap.data() as Omit<Pengguna, "id">)
        : null;

      const setoranList = setoranSnap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<Setoran, "id">),
      }));

      const detailList = detailSnap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<DetailSetoran, "id">),
      }));

      const penarikanList = penarikanSnap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<Penarikan, "id">),
      }));

      const totalKg = roundDecimal(
        detailList
          .filter((d) => d.satuan === "kg")
          .reduce((acc, d) => acc + (Number(d.jumlah) || 0), 0),
        2
      );
      const totalLiter = roundDecimal(
        detailList
          .filter((d) => d.satuan === "liter")
          .reduce((acc, d) => acc + (Number(d.jumlah) || 0), 0),
        2
      );
      const totalPcs = detailList
        .filter((d) => d.satuan === "pcs")
        .reduce((acc, d) => acc + (Number(d.jumlah) || 0), 0);

      const totalNilaiSetoran = setoranList.reduce(
        (acc, s) => acc + (Number(s.total_nilai) || 0),
        0
      );
      const totalPenarikan = penarikanList.reduce(
        (acc, p) => acc + (Number(p.nominal) || 0),
        0
      );

      setSummary({
        saldoTerkini: latestUser ? Number(latestUser.saldo) || 0 : 0,
        kodeNasabah: latestUser?.kode_nasabah ?? user.kode_nasabah ?? "-",
        totalKg,
        totalLiter,
        totalPcs,
        totalNilaiSetoran,
        jumlahSetoran: setoranList.length,
        totalPenarikan,
        jumlahPenarikan: penarikanList.length,
      });

      const sampahData = sampahSnap.docs
        .map((d) => ({
          id: d.id,
          ...(d.data() as Omit<JenisSampah, "id">),
        }))
        .sort((a, b) => a.kode_sampah.localeCompare(b.kode_sampah));
      setKatalog(sampahData);
    } catch (err) {
      console.error("Failed loading nasabah portal:", err);
      toast.error("Gagal memuat data tabungan Anda dari Firestore.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [user.id, user.kode_nasabah, toast]);

  const handleManualRefresh = () => {
    setRefreshing(true);
    void fetchPortalData();
  };

  useEffect(() => {
    let active = true;
    void Promise.resolve().then(() => {
      if (active) {
        void fetchPortalData();
      }
    });
    return () => {
      active = false;
    };
  }, [fetchPortalData]);

  const filteredKatalog = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return katalog.filter((item) => {
      const matchKat =
        selectedKategori === "Semua" || item.kategori === selectedKategori;
      if (!matchKat) return false;
      if (!q) return true;
      return (
        item.kode_sampah.toLowerCase().includes(q) ||
        item.nama_sampah.toLowerCase().includes(q) ||
        item.kategori.toLowerCase().includes(q)
      );
    });
  }, [katalog, searchQuery, selectedKategori]);

  return (
    <div className="space-y-6">
      {/* Hero Digital Passbook Card (#0E3A2A matching Login Backdrop) */}
      <section className="relative overflow-hidden rounded-2xl bg-[#0E3A2A] p-6 sm:p-8 text-white shadow-[0_8px_28px_rgba(14,58,42,0.14)]">
        {/* Soft Radial Glow */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "radial-gradient(circle at 82% 22%, rgba(255, 255, 255, 0.11) 0%, rgba(21, 94, 68, 0.16) 35%, rgba(14, 58, 42, 0) 70%)",
          }}
        />

        {/* Subtle Curved Geometric Lines (same visual language as Login) */}
        <svg
          aria-hidden="true"
          viewBox="0 0 1200 360"
          fill="none"
          preserveAspectRatio="xMidYMid slice"
          className="pointer-events-none absolute inset-0 h-full w-full opacity-[0.07]"
        >
          <path
            d="M-80 290 C 190 90, 470 340, 760 150 C 980 10, 1140 200, 1320 60"
            stroke="#FFFFFF"
            strokeWidth="1.5"
          />
          <path
            d="M-80 210 C 210 30, 500 280, 810 100 C 1010 -10, 1160 140, 1320 20"
            stroke="#FFFFFF"
            strokeWidth="1.2"
          />
          <circle
            cx="980"
            cy="110"
            r="175"
            stroke="#FFFFFF"
            strokeWidth="1"
            strokeDasharray="6 8"
          />
        </svg>

        <div className="relative z-10 space-y-6">
          {/* Top Passbook Header & Actions */}
          <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 border border-white/20 backdrop-blur-sm px-3 py-1 text-[10px] font-semibold tracking-[0.16em] text-emerald-100 uppercase">
                  <Leaf className="h-3.5 w-3.5" />
                  Buku Tabungan Digital
                </span>
                <span className="rounded-full bg-white/10 border border-white/15 px-3 py-1 font-mono tabular-nums text-xs font-semibold text-white">
                  {summary.kodeNasabah || "-"}
                </span>
              </div>

              <p className="mt-5 text-xs font-medium text-emerald-100/80">
                Saldo Tabungan Terkini —{" "}
                <span className="font-semibold text-white">{user.nama}</span>
              </p>

              {loading ? (
                <div className="mt-2 h-11 w-56 animate-pulse rounded-xl bg-white/15" />
              ) : (
                <p className="mt-1 font-mono tabular-nums text-4xl sm:text-5xl font-bold tracking-tight text-white">
                  {formatRupiah(summary.saldoTerkini)}
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={handleManualRefresh}
                disabled={refreshing || loading}
                className="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-4 py-2.5 text-xs font-semibold text-white backdrop-blur-sm transition-colors hover:bg-white/15 disabled:opacity-50 cursor-pointer"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`}
                />
                <span>Perbarui Saldo</span>
              </button>

              <Link
                href="/nasabah/riwayat"
                className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-xs font-bold text-[#0E3A2A] transition-colors hover:bg-[#E8F2EE]"
              >
                <History className="h-4 w-4" />
                <span>Riwayat Transaksi</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>

          {/* 3 Compact Summary Metrics Inside Passbook Card */}
          <div className="grid grid-cols-1 gap-3 border-t border-white/15 pt-5 sm:grid-cols-3">
            <div className="rounded-xl border border-white/10 bg-white/[0.06] px-4 py-3.5 backdrop-blur-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-medium text-emerald-100/75">
                  Total Berat Disetor
                </span>
                <Scale className="h-4 w-4 text-emerald-100/70" />
              </div>
              {loading ? (
                <div className="mt-2 h-6 w-24 animate-pulse rounded bg-white/15" />
              ) : (
                <>
                  <p className="mt-1.5 font-mono tabular-nums text-lg font-bold text-white">
                    {formatAngka(summary.totalKg)} kg
                  </p>
                  {(summary.totalLiter > 0 || summary.totalPcs > 0) && (
                    <p className="mt-0.5 font-mono tabular-nums text-[11px] text-emerald-100/70">
                      {summary.totalLiter > 0
                        ? `${formatAngka(summary.totalLiter)} liter`
                        : ""}
                      {summary.totalLiter > 0 && summary.totalPcs > 0
                        ? " • "
                        : ""}
                      {summary.totalPcs > 0
                        ? `${formatAngka(summary.totalPcs, 0)} pcs`
                        : ""}
                    </p>
                  )}
                </>
              )}
            </div>

            <div className="rounded-xl border border-white/10 bg-white/[0.06] px-4 py-3.5 backdrop-blur-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-medium text-emerald-100/75">
                  Total Setoran
                </span>
                <ArrowDownToLine className="h-4 w-4 text-emerald-100/70" />
              </div>
              {loading ? (
                <div className="mt-2 h-6 w-28 animate-pulse rounded bg-white/15" />
              ) : (
                <>
                  <p className="mt-1.5 font-mono tabular-nums text-lg font-bold text-white">
                    {formatRupiah(summary.totalNilaiSetoran)}
                  </p>
                  <p className="mt-0.5 text-[11px] text-emerald-100/70">
                    <span className="font-mono tabular-nums">
                      {summary.jumlahSetoran}
                    </span>{" "}
                    transaksi setoran
                  </p>
                </>
              )}
            </div>

            <div className="rounded-xl border border-white/10 bg-white/[0.06] px-4 py-3.5 backdrop-blur-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-medium text-emerald-100/75">
                  Total Penarikan
                </span>
                <ArrowUpFromLine className="h-4 w-4 text-emerald-100/70" />
              </div>
              {loading ? (
                <div className="mt-2 h-6 w-28 animate-pulse rounded bg-white/15" />
              ) : (
                <>
                  <p className="mt-1.5 font-mono tabular-nums text-lg font-bold text-white">
                    {formatRupiah(summary.totalPenarikan)}
                  </p>
                  <p className="mt-0.5 text-[11px] text-emerald-100/70">
                    <span className="font-mono tabular-nums">
                      {summary.jumlahPenarikan}
                    </span>{" "}
                    transaksi penarikan
                  </p>
                </>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Read-Only Waste Price Catalog */}
      <section className="rounded-2xl border border-[#E5E3DC] bg-white shadow-[0_1px_3px_rgba(14,58,42,0.04)] overflow-hidden">
        <div className="space-y-3.5 border-b border-[#E5E3DC] p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#E8F2EE] text-[#0E3A2A]">
                <Package className="h-4 w-4" />
              </div>
              <div>
                <h2 className="text-base font-bold text-[#171816]">
                  Katalog Harga Sampah Terkini
                </h2>
                <p className="text-xs text-[#5E645F]">
                  Daftar harga beli resmi Bank Sampah Hijau Lestari
                </p>
              </div>
            </div>

            <div className="relative w-full sm:w-64">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#5E645F]" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari jenis sampah..."
                className="w-full rounded-xl border border-[#DDD9CE] bg-white py-2 pr-3 pl-9 text-xs text-[#171816] placeholder:text-[#5E645F]/60 focus:border-[#155E44] focus:outline-none focus:ring-3 focus:ring-[#155E44]/15"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {(["Semua", ...KATEGORI_LIST] as const).map((kat) => {
              const active = selectedKategori === kat;
              return (
                <button
                  key={kat}
                  type="button"
                  onClick={() => setSelectedKategori(kat)}
                  className={`rounded-full px-3 py-1 text-xs font-semibold transition-all cursor-pointer ${
                    active
                      ? "bg-[#0E3A2A] text-white"
                      : "border border-[#E5E3DC] bg-white text-[#5E645F] hover:border-[#155E44]/40 hover:bg-[#E8F2EE]/60 hover:text-[#0E3A2A]"
                  }`}
                >
                  {kat}
                </button>
              );
            })}
          </div>
        </div>

        {loading ? (
          <TableRowsSkeleton rows={5} cols={4} />
        ) : filteredKatalog.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#E5E3DC] bg-[#F6F5F0] text-[#5E645F]">
              <PackageOpen className="h-5 w-5" />
            </div>
            <p className="mt-3 text-sm font-bold text-[#171816]">
              Jenis sampah tidak ditemukan
            </p>
            <p className="mt-1 text-xs text-[#5E645F]">
              Coba ubah pencarian atau filter kategori di atas.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-[#E5E3DC] bg-[#F6F5F0] text-xs font-semibold tracking-wider text-[#5E645F] uppercase">
                  <th className="px-5 py-3">Kode</th>
                  <th className="px-5 py-3">Nama Jenis Sampah</th>
                  <th className="px-5 py-3">Kategori</th>
                  <th className="px-5 py-3 text-right">Harga Beli</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFECE4]">
                {filteredKatalog.map((item) => (
                  <tr key={item.id} className="hover:bg-[#FAFAF7]">
                    <td className="px-5 py-3.5 whitespace-nowrap">
                      <span className="inline-block rounded-md border border-[#E5E3DC] bg-[#F6F5F0] px-2 py-0.5 font-mono tabular-nums text-xs font-semibold text-[#171816]">
                        {item.kode_sampah}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 font-semibold text-[#171816]">
                      {item.nama_sampah}
                    </td>
                    <td className="px-5 py-3.5 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium ${getKategoriBadgeClass(
                          item.kategori
                        )}`}
                      >
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${getKategoriDotClass(
                            item.kategori
                          )}`}
                        />
                        {item.kategori}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-right whitespace-nowrap">
                      <span className="font-mono tabular-nums font-bold text-[#0E3A2A]">
                        {formatRupiah(item.harga_per_satuan)}
                      </span>
                      <span className="text-xs text-[#5E645F]">
                        /{item.satuan}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Subtle Counter Info Strip */}
      <div className="flex items-start sm:items-center gap-3 rounded-2xl border border-[#C7DDD4] bg-[#E8F2EE]/75 px-5 py-4">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#0E3A2A] text-white">
          <Wallet className="h-4 w-4" />
        </div>
        <div className="text-xs leading-relaxed text-[#0E3A2A]">
          <p className="text-sm font-bold text-[#0E3A2A]">
            Layanan Setor Sampah &amp; Penarikan Tunai di Loket
          </p>
          <p className="mt-0.5 text-[#0E3A2A]/85">
            Sebutkan kode nasabah{" "}
            <span className="font-mono font-bold">
              {summary.kodeNasabah || "-"}
            </span>{" "}
            kepada pengurus saat transaksi di loket. Minimal penarikan saldo
            tunai adalah{" "}
            <span className="font-mono font-semibold">Rp10.000</span>.
          </p>
        </div>
      </div>
    </div>
  );
}

export default function NasabahPortalPage() {
  return (
    <AuthGuard allowedRole="nasabah">
      <NasabahPortalContent />
    </AuthGuard>
  );
}

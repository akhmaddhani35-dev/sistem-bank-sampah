"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  updateDoc,
} from "firebase/firestore";
import {
  Edit3,
  Loader2,
  Package,
  PackageOpen,
  Plus,
  RefreshCw,
  Save,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { AuthGuard } from "@/components/AuthGuard";
import { ConfirmModal } from "@/components/ConfirmModal";
import { TableRowsSkeleton } from "@/components/Skeleton";
import { useToast } from "@/components/ToastProvider";
import { COLLECTIONS, db } from "@/lib/firebase";
import { getKategoriBadgeClass, getKategoriDotClass } from "@/lib/badges";
import { formatAngka, formatRupiah, roundDecimal } from "@/lib/format";
import {
  KATEGORI_LIST,
  SATUAN_LIST,
  type JenisSampah,
  type KategoriSampah,
  type SatuanSampah,
} from "@/types";

interface WasteFormState {
  kode_sampah: string;
  nama_sampah: string;
  kategori: KategoriSampah;
  satuan: SatuanSampah;
  harga_per_satuan: string;
  stok: string;
}

const EMPTY_FORM: WasteFormState = {
  kode_sampah: "",
  nama_sampah: "",
  kategori: "Plastik",
  satuan: "kg",
  harga_per_satuan: "",
  stok: "0",
};

function computeNextKodeSampah(list: JenisSampah[]): string {
  let maxNum = 0;
  for (const item of list) {
    const match = item.kode_sampah.toUpperCase().match(/^SMP(\d+)$/);
    if (match) {
      const n = Number(match[1]);
      if (n > maxNum) maxNum = n;
    }
  }
  return `SMP${String(maxNum + 1).padStart(3, "0")}`;
}

function AdminSampahContent() {
  const toast = useToast();

  const [items, setItems] = useState<JenisSampah[]>([]);
  const [loading, setLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [form, setForm] = useState<WasteFormState>(EMPTY_FORM);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formError, setFormError] = useState("");

  const [searchQuery, setSearchQuery] = useState("");
  const [selectedKategori, setSelectedKategori] = useState<
    "Semua" | KategoriSampah
  >("Semua");

  const [deleteTarget, setDeleteTarget] = useState<JenisSampah | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const fetchItems = useCallback(async () => {
    try {
      const snap = await getDocs(collection(db, COLLECTIONS.JENIS_SAMPAH));
      const data = snap.docs
        .map((d) => ({
          id: d.id,
          ...(d.data() as Omit<JenisSampah, "id">),
        }))
        .sort((a, b) => a.kode_sampah.localeCompare(b.kode_sampah));
      setItems(data);
    } catch (err) {
      console.error("Failed to fetch jenis_sampah:", err);
      toast.error("Gagal memuat katalog jenis sampah.");
    } finally {
      setLoading(false);
    }
  }, [toast]);

  const handleRefresh = () => {
    setLoading(true);
    void fetchItems();
  };

  useEffect(() => {
    let active = true;
    void Promise.resolve().then(() => {
      if (active) {
        void fetchItems();
      }
    });
    return () => {
      active = false;
    };
  }, [fetchItems]);

  const suggestedKode = useMemo(() => computeNextKodeSampah(items), [items]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items.filter((item) => {
      const matchesKategori =
        selectedKategori === "Semua" || item.kategori === selectedKategori;
      if (!matchesKategori) return false;
      if (!q) return true;
      return (
        item.kode_sampah.toLowerCase().includes(q) ||
        item.nama_sampah.toLowerCase().includes(q) ||
        item.kategori.toLowerCase().includes(q)
      );
    });
  }, [items, searchQuery, selectedKategori]);

  const resetForm = () => {
    setForm(EMPTY_FORM);
    setEditingId(null);
    setFormError("");
  };

  const handleStartEdit = (item: JenisSampah) => {
    setEditingId(item.id);
    setForm({
      kode_sampah: item.kode_sampah,
      nama_sampah: item.nama_sampah,
      kategori: item.kategori,
      satuan: item.satuan,
      harga_per_satuan: String(item.harga_per_satuan),
      stok: String(item.stok),
    });
    setFormError("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (isSubmitting) return;

    setFormError("");

    const kode = form.kode_sampah.trim().toUpperCase();
    const nama = form.nama_sampah.trim();
    const harga = Number(form.harga_per_satuan);
    const stok = Number(form.stok);

    if (!kode) {
      const msg = "Kode sampah wajib diisi!";
      setFormError(msg);
      toast.error(msg);
      return;
    }

    if (/\s/.test(kode)) {
      const msg = "Kode sampah tidak boleh mengandung spasi!";
      setFormError(msg);
      toast.error(msg);
      return;
    }

    if (!nama) {
      const msg = "Nama jenis sampah wajib diisi!";
      setFormError(msg);
      toast.error(msg);
      return;
    }

    if (!Number.isFinite(harga) || harga <= 0) {
      const msg = "Harga per satuan harus lebih besar dari Rp0!";
      setFormError(msg);
      toast.error(msg);
      return;
    }

    if (!Number.isFinite(stok) || stok < 0) {
      const msg = "Stok tidak boleh bernilai negatif (minimal 0)!";
      setFormError(msg);
      toast.error(msg);
      return;
    }

    if (form.satuan === "pcs" && !Number.isInteger(stok)) {
      const msg = "Stok untuk satuan pcs harus berupa bilangan bulat!";
      setFormError(msg);
      toast.error(msg);
      return;
    }

    // BR-01: Validasi duplikasi kode & nama (case-insensitive & trim)
    const duplicateKode = items.find(
      (item) =>
        item.id !== editingId &&
        item.kode_sampah.trim().toUpperCase() === kode
    );
    if (duplicateKode) {
      const msg = `Kode sampah "${kode}" sudah digunakan!`;
      setFormError(msg);
      toast.error(msg);
      return;
    }

    const duplicateNama = items.find(
      (item) =>
        item.id !== editingId &&
        item.nama_sampah.trim().toLowerCase() === nama.toLowerCase()
    );
    if (duplicateNama) {
      const msg = `Nama jenis sampah "${nama}" sudah terdaftar!`;
      setFormError(msg);
      toast.error(msg);
      return;
    }

    setIsSubmitting(true);
    try {
      const now = new Date().toISOString();
      const payload = {
        kode_sampah: kode,
        nama_sampah: nama,
        kategori: form.kategori,
        satuan: form.satuan,
        harga_per_satuan: Math.round(harga),
        stok: roundDecimal(stok, 2),
        updated_at: now,
      };

      if (editingId) {
        await updateDoc(doc(db, COLLECTIONS.JENIS_SAMPAH, editingId), payload);
        toast.success(`Jenis sampah "${nama}" berhasil diperbarui.`);
      } else {
        await addDoc(collection(db, COLLECTIONS.JENIS_SAMPAH), {
          ...payload,
          created_at: now,
        });
        toast.success(`Jenis sampah "${nama}" berhasil ditambahkan.`);
      }

      resetForm();
      await fetchItems();
    } catch (err) {
      console.error("Failed saving jenis_sampah:", err);
      toast.error("Gagal menyimpan data jenis sampah ke Firestore.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget || isDeleting) return;

    setIsDeleting(true);
    try {
      await deleteDoc(doc(db, COLLECTIONS.JENIS_SAMPAH, deleteTarget.id));
      toast.success(
        `Jenis sampah "${deleteTarget.nama_sampah}" berhasil dihapus.`
      );
      if (editingId === deleteTarget.id) {
        resetForm();
      }
      setDeleteTarget(null);
      await fetchItems();
    } catch (err) {
      console.error("Failed deleting jenis_sampah:", err);
      toast.error("Gagal menghapus data jenis sampah.");
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col gap-3 border-b border-[#E5E3DC] pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-semibold tracking-[0.16em] text-[#155E44] uppercase">
            Data Master
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-[#171816]">
            Kelola Data Master Jenis Sampah
          </h1>
          <p className="mt-1 text-sm text-[#5E645F]">
            Atur katalog jenis sampah, harga beli per satuan, kategori, dan stok
            gudang.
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
          <span>Muat Ulang</span>
        </button>
      </div>

      {/* 2-Column Layout: Form Left / Catalog Table Right */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
        {/* Left Form Panel */}
        <div className="lg:col-span-5 rounded-2xl border border-[#E5E3DC] bg-white p-5 sm:p-6 shadow-[0_1px_3px_rgba(14,58,42,0.04)]">
          <div className="flex items-center justify-between gap-2 pb-4 border-b border-[#EFECE4]">
            <div className="flex items-center gap-2.5">
              <div
                className={`flex h-9 w-9 items-center justify-center rounded-xl ${
                  editingId
                    ? "bg-[#FBF0EC] text-[#A84420]"
                    : "bg-[#E8F2EE] text-[#0E3A2A]"
                }`}
              >
                {editingId ? (
                  <Edit3 className="h-4 w-4" />
                ) : (
                  <Plus className="h-4 w-4" />
                )}
              </div>
              <div>
                <h2 className="text-base font-bold text-[#171816]">
                  {editingId ? "Edit Jenis Sampah" : "Tambah Jenis Sampah"}
                </h2>
                <p className="text-xs text-[#5E645F]">
                  {editingId
                    ? "Perbarui rincian katalog terpilih"
                    : "Tambahkan item sampah baru ke katalog"}
                </p>
              </div>
            </div>

            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="inline-flex items-center gap-1 rounded-lg border border-[#E5E3DC] bg-[#F6F5F0] px-2.5 py-1.5 text-xs font-semibold text-[#5E645F] hover:text-[#171816] cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
                <span>Batal</span>
              </button>
            )}
          </div>

          {formError && (
            <div className="mt-4 rounded-xl border border-[#A84420]/30 bg-[#FBF0EC] px-3.5 py-2.5 text-xs font-medium text-[#A84420]">
              {formError}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-4 space-y-4" noValidate>
            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label
                  htmlFor="kode_sampah"
                  className="text-xs font-semibold text-[#171816]"
                >
                  Kode Sampah <span className="text-[#A84420]">*</span>
                </label>
                {!editingId && (
                  <button
                    type="button"
                    onClick={() =>
                      setForm((prev) => ({
                        ...prev,
                        kode_sampah: suggestedKode,
                      }))
                    }
                    className="font-mono text-[11px] font-semibold text-[#155E44] hover:text-[#104935] cursor-pointer"
                  >
                    Auto ({suggestedKode})
                  </button>
                )}
              </div>
              <input
                id="kode_sampah"
                type="text"
                value={form.kode_sampah}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    kode_sampah: e.target.value.toUpperCase(),
                  }))
                }
                placeholder={`Contoh: ${suggestedKode}`}
                disabled={isSubmitting}
                className="w-full rounded-xl border border-[#DDD9CE] bg-white px-3.5 py-2.5 font-mono tabular-nums text-sm uppercase text-[#171816] placeholder:normal-case placeholder:font-sans placeholder:text-[#5E645F]/60 focus:border-[#155E44] focus:outline-none focus:ring-3 focus:ring-[#155E44]/15 disabled:opacity-60"
              />
            </div>

            <div>
              <label
                htmlFor="nama_sampah"
                className="mb-1.5 block text-xs font-semibold text-[#171816]"
              >
                Nama Jenis Sampah <span className="text-[#A84420]">*</span>
              </label>
              <input
                id="nama_sampah"
                type="text"
                value={form.nama_sampah}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, nama_sampah: e.target.value }))
                }
                placeholder="Contoh: Botol Plastik PET Bening"
                disabled={isSubmitting}
                className="w-full rounded-xl border border-[#DDD9CE] bg-white px-3.5 py-2.5 text-sm text-[#171816] placeholder:text-[#5E645F]/60 focus:border-[#155E44] focus:outline-none focus:ring-3 focus:ring-[#155E44]/15 disabled:opacity-60"
              />
            </div>

            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="kategori"
                  className="mb-1.5 block text-xs font-semibold text-[#171816]"
                >
                  Kategori <span className="text-[#A84420]">*</span>
                </label>
                <select
                  id="kategori"
                  value={form.kategori}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      kategori: e.target.value as KategoriSampah,
                    }))
                  }
                  disabled={isSubmitting}
                  className="w-full rounded-xl border border-[#DDD9CE] bg-white px-3.5 py-2.5 text-sm text-[#171816] focus:border-[#155E44] focus:outline-none focus:ring-3 focus:ring-[#155E44]/15 disabled:opacity-60"
                >
                  {KATEGORI_LIST.map((kat) => (
                    <option key={kat} value={kat}>
                      {kat}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="satuan"
                  className="mb-1.5 block text-xs font-semibold text-[#171816]"
                >
                  Satuan <span className="text-[#A84420]">*</span>
                </label>
                <select
                  id="satuan"
                  value={form.satuan}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      satuan: e.target.value as SatuanSampah,
                    }))
                  }
                  disabled={isSubmitting}
                  className="w-full rounded-xl border border-[#DDD9CE] bg-white px-3.5 py-2.5 text-sm text-[#171816] focus:border-[#155E44] focus:outline-none focus:ring-3 focus:ring-[#155E44]/15 disabled:opacity-60"
                >
                  {SATUAN_LIST.map((sat) => (
                    <option key={sat} value={sat}>
                      {sat}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="harga_per_satuan"
                  className="mb-1.5 block text-xs font-semibold text-[#171816]"
                >
                  Harga Beli (Rp / {form.satuan}){" "}
                  <span className="text-[#A84420]">*</span>
                </label>
                <input
                  id="harga_per_satuan"
                  type="number"
                  min="1"
                  step="100"
                  value={form.harga_per_satuan}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      harga_per_satuan: e.target.value,
                    }))
                  }
                  placeholder="Contoh: 3000"
                  disabled={isSubmitting}
                  className="w-full rounded-xl border border-[#DDD9CE] bg-white px-3.5 py-2.5 font-mono tabular-nums text-sm text-[#171816] placeholder:font-sans placeholder:text-[#5E645F]/60 focus:border-[#155E44] focus:outline-none focus:ring-3 focus:ring-[#155E44]/15 disabled:opacity-60"
                />
              </div>

              <div>
                <label
                  htmlFor="stok"
                  className="mb-1.5 block text-xs font-semibold text-[#171816]"
                >
                  Stok Gudang ({form.satuan}){" "}
                  <span className="text-[#A84420]">*</span>
                </label>
                <input
                  id="stok"
                  type="number"
                  min="0"
                  step={form.satuan === "pcs" ? "1" : "0.1"}
                  value={form.stok}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, stok: e.target.value }))
                  }
                  placeholder="0"
                  disabled={isSubmitting}
                  className="w-full rounded-xl border border-[#DDD9CE] bg-white px-3.5 py-2.5 font-mono tabular-nums text-sm text-[#171816] placeholder:text-[#5E645F]/60 focus:border-[#155E44] focus:outline-none focus:ring-3 focus:ring-[#155E44]/15 disabled:opacity-60"
                />
              </div>
            </div>

            <div className="flex items-center gap-2.5 pt-2">
              <button
                type="submit"
                disabled={isSubmitting}
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#155E44] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#104935] disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Menyimpan...</span>
                  </>
                ) : editingId ? (
                  <>
                    <Save className="h-4 w-4" />
                    <span>Simpan Perubahan</span>
                  </>
                ) : (
                  <>
                    <Plus className="h-4 w-4" />
                    <span>Tambah Jenis Sampah</span>
                  </>
                )}
              </button>

              {editingId && (
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={resetForm}
                  className="rounded-xl border border-[#E5E3DC] bg-white px-4 py-2.5 text-sm font-semibold text-[#171816] hover:bg-[#F6F5F0] cursor-pointer"
                >
                  Batal
                </button>
              )}
            </div>
          </form>
        </div>

        {/* Right Catalog Table Panel */}
        <div className="lg:col-span-7 rounded-2xl border border-[#E5E3DC] bg-white shadow-[0_1px_3px_rgba(14,58,42,0.04)] overflow-hidden">
          <div className="space-y-3.5 border-b border-[#E5E3DC] p-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-2">
                <Package className="h-4 w-4 text-[#0E3A2A]" />
                <h2 className="text-base font-bold text-[#171816]">
                  Katalog Jenis Sampah
                </h2>
                <span className="rounded-full bg-[#F6F5F0] border border-[#E5E3DC] px-2.5 py-0.5 font-mono tabular-nums text-xs font-semibold text-[#5E645F]">
                  {filteredItems.length}/{items.length}
                </span>
              </div>

              <div className="relative w-full sm:w-64">
                <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#5E645F]" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Cari kode atau nama..."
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
            <TableRowsSkeleton rows={6} cols={5} />
          ) : filteredItems.length === 0 ? (
            <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-[#E5E3DC] bg-[#F6F5F0] text-[#5E645F]">
                <PackageOpen className="h-6 w-6" />
              </div>
              <p className="mt-3 text-sm font-bold text-[#171816]">
                Tidak ada jenis sampah ditemukan
              </p>
              <p className="mt-1 max-w-xs text-xs text-[#5E645F]">
                {searchQuery || selectedKategori !== "Semua"
                  ? "Coba ubah kata kunci pencarian atau pilih kategori Semua."
                  : "Mulai tambahkan data jenis sampah melalui formulir di samping."}
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-[#E5E3DC] bg-[#F6F5F0] text-xs font-semibold tracking-wider text-[#5E645F] uppercase">
                    <th className="px-4 py-3">Kode &amp; Jenis Sampah</th>
                    <th className="px-4 py-3">Kategori</th>
                    <th className="px-4 py-3 text-right">Harga Beli</th>
                    <th className="px-4 py-3 text-right">Stok</th>
                    <th className="px-4 py-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFECE4]">
                  {filteredItems.map((item) => {
                    const isEditingRow = editingId === item.id;
                    return (
                      <tr
                        key={item.id}
                        className={`transition-colors ${
                          isEditingRow
                            ? "bg-[#E8F2EE]/55"
                            : "hover:bg-[#FAFAF7]"
                        }`}
                      >
                        <td className="px-4 py-3.5">
                          <span className="inline-block rounded-md border border-[#E5E3DC] bg-[#F6F5F0] px-1.5 py-0.5 font-mono tabular-nums text-[11px] font-semibold text-[#171816]">
                            {item.kode_sampah}
                          </span>
                          <p className="mt-1 font-semibold text-[#171816]">
                            {item.nama_sampah}
                          </p>
                        </td>
                        <td className="px-4 py-3.5">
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
                        <td className="px-4 py-3.5 text-right whitespace-nowrap">
                          <span className="font-mono tabular-nums font-semibold text-[#0E3A2A]">
                            {formatRupiah(item.harga_per_satuan)}
                          </span>
                          <span className="text-xs text-[#5E645F]">
                            /{item.satuan}
                          </span>
                        </td>
                        <td className="px-4 py-3.5 text-right whitespace-nowrap">
                          <span
                            className={`inline-flex items-center rounded-lg px-2 py-1 font-mono tabular-nums text-xs font-semibold ${
                              item.stok > 0
                                ? "bg-[#E8F2EE] text-[#0E3A2A]"
                                : "bg-[#FBF0EC] text-[#A84420]"
                            }`}
                          >
                            {formatAngka(item.stok)} {item.satuan}
                          </span>
                        </td>
                        <td className="px-4 py-3.5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleStartEdit(item)}
                              title="Edit jenis sampah"
                              className="inline-flex items-center gap-1 rounded-lg border border-[#E5E3DC] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#171816] transition-colors hover:border-[#155E44]/40 hover:bg-[#E8F2EE] hover:text-[#0E3A2A] cursor-pointer"
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                              <span className="hidden sm:inline">Edit</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(item)}
                              title="Hapus jenis sampah"
                              className="inline-flex items-center gap-1 rounded-lg border border-[#E5E3DC] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#A84420] transition-colors hover:border-[#A84420]/35 hover:bg-[#FBF0EC] cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              <span className="hidden sm:inline">Hapus</span>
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
      </div>

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Hapus Jenis Sampah?"
        description="Data jenis sampah yang dihapus tidak lagi tersedia untuk transaksi setoran baru. Riwayat transaksi terdahulu tetap terjaga."
        itemName={
          deleteTarget
            ? `${deleteTarget.kode_sampah} — ${deleteTarget.nama_sampah}`
            : undefined
        }
        confirmLabel="Ya, Hapus Sampah"
        loading={isDeleting}
        onConfirm={() => void handleConfirmDelete()}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}

export default function AdminSampahPage() {
  return (
    <AuthGuard allowedRole="admin">
      <AdminSampahContent />
    </AuthGuard>
  );
}

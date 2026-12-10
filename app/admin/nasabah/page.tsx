"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  updateDoc,
} from "firebase/firestore";
import {
  Edit3,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  MapPin,
  Phone,
  RefreshCw,
  Save,
  Search,
  Trash2,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { AuthGuard } from "@/components/AuthGuard";
import { ConfirmModal } from "@/components/ConfirmModal";
import { TableRowsSkeleton } from "@/components/Skeleton";
import { useToast } from "@/components/ToastProvider";
import { COLLECTIONS, db } from "@/lib/firebase";
import { hashPassword } from "@/lib/crypto";
import { formatRupiah } from "@/lib/format";
import type { Pengguna } from "@/types";

interface NasabahFormState {
  kode_nasabah: string;
  nama: string;
  username: string;
  password: string;
  no_telepon: string;
  alamat: string;
}

const EMPTY_FORM: NasabahFormState = {
  kode_nasabah: "",
  nama: "",
  username: "",
  password: "",
  no_telepon: "",
  alamat: "",
};

function computeNextKodeNasabah(list: Pengguna[]): string {
  let maxNum = 0;
  for (const n of list) {
    const match = (n.kode_nasabah ?? "").toUpperCase().match(/^NSB(\d+)$/);
    if (match) {
      const val = Number(match[1]);
      if (val > maxNum) maxNum = val;
    }
  }
  return `NSB${String(maxNum + 1).padStart(3, "0")}`;
}

function AdminNasabahContent() {
  const toast = useToast();

  const [allUsers, setAllUsers] = useState<Pengguna[]>([]);
  const [loading, setLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [form, setForm] = useState<NasabahFormState>(EMPTY_FORM);
  const [editingNasabah, setEditingNasabah] = useState<Pengguna | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [formError, setFormError] = useState("");

  const [searchQuery, setSearchQuery] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<Pengguna | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const fetchUsers = useCallback(async () => {
    try {
      const snap = await getDocs(collection(db, COLLECTIONS.PENGGUNA));
      const data = snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<Pengguna, "id">),
      }));
      setAllUsers(data);
    } catch (err) {
      console.error("Failed loading pengguna:", err);
      toast.error("Gagal memuat daftar nasabah dari Firestore.");
    } finally {
      setLoading(false);
    }
  }, [toast]);

  const handleRefresh = () => {
    setLoading(true);
    void fetchUsers();
  };

  useEffect(() => {
    let active = true;
    void Promise.resolve().then(() => {
      if (active) {
        void fetchUsers();
      }
    });
    return () => {
      active = false;
    };
  }, [fetchUsers]);

  const nasabahList = useMemo(() => {
    return allUsers
      .filter((u) => u.role === "nasabah")
      .sort((a, b) =>
        (a.kode_nasabah ?? "").localeCompare(b.kode_nasabah ?? "")
      );
  }, [allUsers]);

  const suggestedKode = useMemo(
    () => computeNextKodeNasabah(nasabahList),
    [nasabahList]
  );

  const filteredNasabah = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return nasabahList;
    return nasabahList.filter(
      (n) =>
        (n.kode_nasabah ?? "").toLowerCase().includes(q) ||
        n.nama.toLowerCase().includes(q) ||
        n.username.toLowerCase().includes(q) ||
        (n.no_telepon ?? "").toLowerCase().includes(q) ||
        (n.alamat ?? "").toLowerCase().includes(q)
    );
  }, [nasabahList, searchQuery]);

  const resetForm = () => {
    setForm(EMPTY_FORM);
    setEditingNasabah(null);
    setShowPassword(false);
    setFormError("");
  };

  const handleStartEdit = (nasabah: Pengguna) => {
    setEditingNasabah(nasabah);
    setForm({
      kode_nasabah: nasabah.kode_nasabah ?? "",
      nama: nasabah.nama,
      username: nasabah.username,
      password: "",
      no_telepon: nasabah.no_telepon ?? "",
      alamat: nasabah.alamat ?? "",
    });
    setShowPassword(false);
    setFormError("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (isSubmitting) return;

    setFormError("");

    const kode = form.kode_nasabah.trim().toUpperCase();
    const nama = form.nama.trim();
    const usernameRaw = form.username.trim().toLowerCase();
    const passwordRaw = form.password;
    const noTelepon = form.no_telepon.trim();
    const alamat = form.alamat.trim();

    if (!kode) {
      const msg = "Kode nasabah wajib diisi!";
      setFormError(msg);
      toast.error(msg);
      return;
    }

    if (/\s/.test(kode)) {
      const msg = "Kode nasabah tidak boleh mengandung spasi!";
      setFormError(msg);
      toast.error(msg);
      return;
    }

    if (!nama) {
      const msg = "Nama lengkap nasabah wajib diisi!";
      setFormError(msg);
      toast.error(msg);
      return;
    }

    if (!usernameRaw) {
      const msg = "Username wajib diisi!";
      setFormError(msg);
      toast.error(msg);
      return;
    }

    if (/\s/.test(usernameRaw)) {
      const msg = "Username harus lowercase tanpa spasi!";
      setFormError(msg);
      toast.error(msg);
      return;
    }

    if (!/^[a-z0-9._-]+$/.test(usernameRaw)) {
      const msg =
        "Username hanya boleh berisi huruf kecil, angka, titik, garis bawah, atau tanda hubung!";
      setFormError(msg);
      toast.error(msg);
      return;
    }

    // BR-03: Password min 6 chars on create, or when resetting during edit
    if (!editingNasabah) {
      if (passwordRaw.length < 6) {
        const msg = "Password wajib diisi minimal 6 karakter!";
        setFormError(msg);
        toast.error(msg);
        return;
      }
    } else if (passwordRaw.length > 0 && passwordRaw.length < 6) {
      const msg = "Password baru minimal 6 karakter!";
      setFormError(msg);
      toast.error(msg);
      return;
    }

    // BR-01: Duplicate Kode Nasabah & Username check (case-insensitive & trim)
    const duplicateKode = nasabahList.find(
      (n) =>
        n.id !== editingNasabah?.id &&
        (n.kode_nasabah ?? "").trim().toUpperCase() === kode
    );
    if (duplicateKode) {
      const msg = `Kode nasabah "${kode}" sudah terdaftar!`;
      setFormError(msg);
      toast.error(msg);
      return;
    }

    const duplicateUsername = allUsers.find(
      (u) =>
        u.id !== editingNasabah?.id &&
        u.username.trim().toLowerCase() === usernameRaw
    );
    if (duplicateUsername) {
      const msg = `Username "${usernameRaw}" sudah digunakan oleh akun lain!`;
      setFormError(msg);
      toast.error(msg);
      return;
    }

    setIsSubmitting(true);
    try {
      const now = new Date().toISOString();

      if (editingNasabah) {
        const updatePayload: Record<string, unknown> = {
          kode_nasabah: kode,
          nama,
          username: usernameRaw,
          no_telepon: noTelepon,
          alamat,
          updated_at: now,
        };

        if (passwordRaw.length >= 6) {
          updatePayload.password = await hashPassword(passwordRaw);
        }

        await updateDoc(
          doc(db, COLLECTIONS.PENGGUNA, editingNasabah.id),
          updatePayload
        );
        toast.success(`Data nasabah "${nama}" berhasil diperbarui.`);
      } else {
        const hashedPassword = await hashPassword(passwordRaw);
        await addDoc(collection(db, COLLECTIONS.PENGGUNA), {
          kode_nasabah: kode,
          nama,
          username: usernameRaw,
          password: hashedPassword,
          role: "nasabah",
          no_telepon: noTelepon,
          alamat,
          saldo: 0,
          created_at: now,
          updated_at: now,
        });
        toast.success(`Akun nasabah "${nama}" berhasil didaftarkan.`);
      }

      resetForm();
      await fetchUsers();
    } catch (err) {
      console.error("Failed saving nasabah:", err);
      toast.error("Gagal menyimpan data nasabah ke Firestore.");
    } finally {
      setIsSubmitting(false);
    }
  };

  // BR-09: Reject deleting customer who still has positive balance
  const handleRequestDelete = (nasabah: Pengguna) => {
    if ((Number(nasabah.saldo) || 0) > 0) {
      toast.error(
        "Akun nasabah yang masih memiliki saldo tidak dapat dihapus!"
      );
      return;
    }
    setDeleteTarget(nasabah);
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget || isDeleting) return;

    setIsDeleting(true);
    try {
      const latestSnap = await getDoc(
        doc(db, COLLECTIONS.PENGGUNA, deleteTarget.id)
      );
      if (latestSnap.exists()) {
        const latestSaldo = Number(latestSnap.data().saldo) || 0;
        if (latestSaldo > 0) {
          toast.error(
            "Akun nasabah yang masih memiliki saldo tidak dapat dihapus!"
          );
          setDeleteTarget(null);
          await fetchUsers();
          return;
        }
      }

      await deleteDoc(doc(db, COLLECTIONS.PENGGUNA, deleteTarget.id));
      toast.success(`Akun nasabah "${deleteTarget.nama}" berhasil dihapus.`);
      if (editingNasabah?.id === deleteTarget.id) {
        resetForm();
      }
      setDeleteTarget(null);
      await fetchUsers();
    } catch (err) {
      console.error("Failed deleting nasabah:", err);
      toast.error("Gagal menghapus akun nasabah.");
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
            Manajemen Anggota
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-[#171816]">
            Kelola Data &amp; Akun Nasabah
          </h1>
          <p className="mt-1 text-sm text-[#5E645F]">
            Daftarkan nasabah baru, kelola akses akun portal mandiri, serta
            pantau saldo tabungan.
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

      {/* 2-Column Layout: Form Left / Table Right */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
        {/* Left Form Panel */}
        <div className="lg:col-span-5 rounded-2xl border border-[#E5E3DC] bg-white p-5 sm:p-6 shadow-[0_1px_3px_rgba(14,58,42,0.04)]">
          <div className="flex items-center justify-between gap-2 pb-4 border-b border-[#EFECE4]">
            <div className="flex items-center gap-2.5">
              <div
                className={`flex h-9 w-9 items-center justify-center rounded-xl ${
                  editingNasabah
                    ? "bg-[#FBF0EC] text-[#A84420]"
                    : "bg-[#E8F2EE] text-[#0E3A2A]"
                }`}
              >
                {editingNasabah ? (
                  <Edit3 className="h-4 w-4" />
                ) : (
                  <UserPlus className="h-4 w-4" />
                )}
              </div>
              <div>
                <h2 className="text-base font-bold text-[#171816]">
                  {editingNasabah ? "Edit Data Nasabah" : "Tambah Nasabah Baru"}
                </h2>
                <p className="text-xs text-[#5E645F]">
                  {editingNasabah
                    ? "Perbarui profil atau reset password akun"
                    : "Saldo awal otomatis dimulai dari Rp0"}
                </p>
              </div>
            </div>

            {editingNasabah && (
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
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label
                    htmlFor="kode_nasabah"
                    className="text-xs font-semibold text-[#171816]"
                  >
                    Kode Nasabah <span className="text-[#A84420]">*</span>
                  </label>
                  {!editingNasabah && (
                    <button
                      type="button"
                      onClick={() =>
                        setForm((prev) => ({
                          ...prev,
                          kode_nasabah: suggestedKode,
                        }))
                      }
                      className="font-mono text-[11px] font-semibold text-[#155E44] hover:text-[#104935] cursor-pointer"
                    >
                      Auto ({suggestedKode})
                    </button>
                  )}
                </div>
                <input
                  id="kode_nasabah"
                  type="text"
                  value={form.kode_nasabah}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      kode_nasabah: e.target.value.toUpperCase(),
                    }))
                  }
                  placeholder={suggestedKode}
                  disabled={isSubmitting}
                  className="w-full rounded-xl border border-[#DDD9CE] bg-white px-3.5 py-2.5 font-mono tabular-nums text-sm uppercase text-[#171816] placeholder:font-sans placeholder:text-[#5E645F]/60 focus:border-[#155E44] focus:outline-none focus:ring-3 focus:ring-[#155E44]/15 disabled:opacity-60"
                />
              </div>

              <div>
                <label
                  htmlFor="username"
                  className="mb-1.5 block text-xs font-semibold text-[#171816]"
                >
                  Username Login <span className="text-[#A84420]">*</span>
                </label>
                <input
                  id="username"
                  type="text"
                  value={form.username}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      username: e.target.value.toLowerCase().replace(/\s+/g, ""),
                    }))
                  }
                  placeholder="tanpa_spasi"
                  disabled={isSubmitting}
                  className="w-full rounded-xl border border-[#DDD9CE] bg-white px-3.5 py-2.5 font-mono text-sm lowercase text-[#171816] placeholder:font-sans placeholder:text-[#5E645F]/60 focus:border-[#155E44] focus:outline-none focus:ring-3 focus:ring-[#155E44]/15 disabled:opacity-60"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="nama_nasabah"
                className="mb-1.5 block text-xs font-semibold text-[#171816]"
              >
                Nama Lengkap <span className="text-[#A84420]">*</span>
              </label>
              <input
                id="nama_nasabah"
                type="text"
                value={form.nama}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, nama: e.target.value }))
                }
                placeholder="Contoh: Siti Aminah"
                disabled={isSubmitting}
                className="w-full rounded-xl border border-[#DDD9CE] bg-white px-3.5 py-2.5 text-sm text-[#171816] placeholder:text-[#5E645F]/60 focus:border-[#155E44] focus:outline-none focus:ring-3 focus:ring-[#155E44]/15 disabled:opacity-60"
              />
            </div>

            <div>
              <label
                htmlFor="password_nasabah"
                className="mb-1.5 block text-xs font-semibold text-[#171816]"
              >
                {editingNasabah
                  ? "Reset Password (Opsional)"
                  : "Password Akun"}{" "}
                {!editingNasabah && <span className="text-[#A84420]">*</span>}
              </label>
              <div className="relative">
                <input
                  id="password_nasabah"
                  type={showPassword ? "text" : "password"}
                  value={form.password}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, password: e.target.value }))
                  }
                  placeholder={
                    editingNasabah
                      ? "Kosongkan jika tidak mengubah password"
                      : "Minimal 6 karakter (enkripsi SHA-256)"
                  }
                  disabled={isSubmitting}
                  className="w-full rounded-xl border border-[#DDD9CE] bg-white py-2.5 pr-11 pl-3.5 text-sm text-[#171816] placeholder:text-[#5E645F]/60 focus:border-[#155E44] focus:outline-none focus:ring-3 focus:ring-[#155E44]/15 disabled:opacity-60"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={
                    showPassword ? "Sembunyikan password" : "Tampilkan password"
                  }
                  className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-lg p-1.5 text-[#5E645F] hover:bg-[#F6F5F0] hover:text-[#171816] cursor-pointer"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
              <p className="mt-1 text-[11px] text-[#5E645F]">
                Password dienkripsi menggunakan SHA-256 sebelum disimpan.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="no_telepon"
                  className="mb-1.5 block text-xs font-semibold text-[#171816]"
                >
                  No. Telepon
                </label>
                <input
                  id="no_telepon"
                  type="tel"
                  value={form.no_telepon}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, no_telepon: e.target.value }))
                  }
                  placeholder="0812xxxxxxxx"
                  disabled={isSubmitting}
                  className="w-full rounded-xl border border-[#DDD9CE] bg-white px-3.5 py-2.5 font-mono text-sm text-[#171816] placeholder:font-sans placeholder:text-[#5E645F]/60 focus:border-[#155E44] focus:outline-none focus:ring-3 focus:ring-[#155E44]/15 disabled:opacity-60"
                />
              </div>

              <div>
                <label
                  htmlFor="saldo_readonly"
                  className="mb-1.5 flex items-center gap-1 text-xs font-semibold text-[#171816]"
                >
                  <span>Saldo Tabungan</span>
                  <Lock className="h-3 w-3 text-[#5E645F]" />
                </label>
                <input
                  id="saldo_readonly"
                  type="text"
                  readOnly
                  value={formatRupiah(
                    editingNasabah ? editingNasabah.saldo : 0
                  )}
                  className="w-full cursor-not-allowed rounded-xl border border-[#E5E3DC] bg-[#F6F5F0] px-3.5 py-2.5 font-mono tabular-nums text-sm font-semibold text-[#0E3A2A]"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="alamat"
                className="mb-1.5 block text-xs font-semibold text-[#171816]"
              >
                Alamat Lengkap
              </label>
              <textarea
                id="alamat"
                rows={2}
                value={form.alamat}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, alamat: e.target.value }))
                }
                placeholder="Jl. Melati No. 5, RT 02 / RW 03"
                disabled={isSubmitting}
                className="w-full resize-none rounded-xl border border-[#DDD9CE] bg-white px-3.5 py-2.5 text-sm text-[#171816] placeholder:text-[#5E645F]/60 focus:border-[#155E44] focus:outline-none focus:ring-3 focus:ring-[#155E44]/15 disabled:opacity-60"
              />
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
                ) : editingNasabah ? (
                  <>
                    <Save className="h-4 w-4" />
                    <span>Simpan Perubahan</span>
                  </>
                ) : (
                  <>
                    <UserPlus className="h-4 w-4" />
                    <span>Daftarkan Nasabah</span>
                  </>
                )}
              </button>

              {editingNasabah && (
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

        {/* Right Nasabah Table Panel */}
        <div className="lg:col-span-7 rounded-2xl border border-[#E5E3DC] bg-white shadow-[0_1px_3px_rgba(14,58,42,0.04)] overflow-hidden">
          <div className="flex flex-col gap-3 border-b border-[#E5E3DC] p-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2">
              <Users className="h-4 w-4 text-[#0E3A2A]" />
              <h2 className="text-base font-bold text-[#171816]">
                Daftar Nasabah Terdaftar
              </h2>
              <span className="rounded-full border border-[#E5E3DC] bg-[#F6F5F0] px-2.5 py-0.5 font-mono tabular-nums text-xs font-semibold text-[#5E645F]">
                {filteredNasabah.length}
              </span>
            </div>

            <div className="relative w-full sm:w-64">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#5E645F]" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari kode, nama, username..."
                className="w-full rounded-xl border border-[#DDD9CE] bg-white py-2 pr-3 pl-9 text-xs text-[#171816] placeholder:text-[#5E645F]/60 focus:border-[#155E44] focus:outline-none focus:ring-3 focus:ring-[#155E44]/15"
              />
            </div>
          </div>

          {loading ? (
            <TableRowsSkeleton rows={5} cols={4} />
          ) : filteredNasabah.length === 0 ? (
            <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-[#E5E3DC] bg-[#F6F5F0] text-[#5E645F]">
                <Users className="h-6 w-6" />
              </div>
              <p className="mt-3 text-sm font-bold text-[#171816]">
                Tidak ada data nasabah ditemukan
              </p>
              <p className="mt-1 max-w-xs text-xs text-[#5E645F]">
                {searchQuery
                  ? "Coba kata kunci pencarian lainnya."
                  : "Daftarkan nasabah pertama melalui formulir di sebelah kiri."}
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-[#E5E3DC] bg-[#F6F5F0] text-xs font-semibold tracking-wider text-[#5E645F] uppercase">
                    <th className="px-4 py-3">Nasabah</th>
                    <th className="px-4 py-3">Kontak &amp; Alamat</th>
                    <th className="px-4 py-3 text-right">Saldo Tabungan</th>
                    <th className="px-4 py-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFECE4]">
                  {filteredNasabah.map((nasabah) => {
                    const isEditingRow = editingNasabah?.id === nasabah.id;
                    const hasBalance = (Number(nasabah.saldo) || 0) > 0;
                    return (
                      <tr
                        key={nasabah.id}
                        className={`transition-colors ${
                          isEditingRow
                            ? "bg-[#E8F2EE]/55"
                            : "hover:bg-[#FAFAF7]"
                        }`}
                      >
                        <td className="px-4 py-3.5">
                          <div className="flex items-center gap-1.5">
                            <span className="inline-block rounded-md bg-[#E8F2EE] px-1.5 py-0.5 font-mono tabular-nums text-[11px] font-semibold text-[#0E3A2A]">
                              {nasabah.kode_nasabah || "-"}
                            </span>
                            <span className="font-mono text-xs text-[#5E645F]">
                              @{nasabah.username}
                            </span>
                          </div>
                          <p className="mt-1 font-semibold text-[#171816]">
                            {nasabah.nama}
                          </p>
                        </td>
                        <td className="px-4 py-3.5 text-xs text-[#5E645F]">
                          <div className="flex items-center gap-1.5">
                            <Phone className="h-3.5 w-3.5 shrink-0 text-[#5E645F]/75" />
                            <span className="font-mono tabular-nums">
                              {nasabah.no_telepon || "-"}
                            </span>
                          </div>
                          <div className="mt-1 flex items-start gap-1.5">
                            <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#5E645F]/75" />
                            <span className="line-clamp-2">
                              {nasabah.alamat || "-"}
                            </span>
                          </div>
                        </td>
                        <td className="px-4 py-3.5 text-right whitespace-nowrap">
                          <span
                            className={`inline-flex items-center rounded-lg px-2.5 py-1 font-mono tabular-nums text-sm font-semibold ${
                              hasBalance
                                ? "bg-[#E8F2EE] text-[#0E3A2A]"
                                : "bg-[#F6F5F0] text-[#5E645F]"
                            }`}
                          >
                            {formatRupiah(nasabah.saldo)}
                          </span>
                        </td>
                        <td className="px-4 py-3.5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleStartEdit(nasabah)}
                              title="Edit nasabah"
                              className="inline-flex items-center gap-1 rounded-lg border border-[#E5E3DC] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#171816] transition-colors hover:border-[#155E44]/40 hover:bg-[#E8F2EE] hover:text-[#0E3A2A] cursor-pointer"
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                              <span className="hidden sm:inline">Edit</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRequestDelete(nasabah)}
                              title={
                                hasBalance
                                  ? "Nasabah bersaldo > Rp0 tidak dapat dihapus"
                                  : "Hapus akun nasabah"
                              }
                              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                                hasBalance
                                  ? "border-[#E5E3DC] bg-[#F6F5F0] text-[#5E645F]/60 hover:border-[#A84420]/30 hover:bg-[#FBF0EC] hover:text-[#A84420]"
                                  : "border-[#E5E3DC] bg-white text-[#A84420] hover:border-[#A84420]/35 hover:bg-[#FBF0EC]"
                              }`}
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
        title="Hapus Akun Nasabah?"
        description="Akun nasabah ini akan dihapus permanen dan tidak lagi dapat digunakan untuk masuk ke portal nasabah."
        itemName={
          deleteTarget
            ? `${deleteTarget.kode_nasabah ?? ""} — ${deleteTarget.nama} (@${deleteTarget.username})`
            : undefined
        }
        confirmLabel="Ya, Hapus Nasabah"
        loading={isDeleting}
        onConfirm={() => void handleConfirmDelete()}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}

export default function AdminNasabahPage() {
  return (
    <AuthGuard allowedRole="admin">
      <AdminNasabahContent />
    </AuthGuard>
  );
}

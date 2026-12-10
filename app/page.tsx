"use client";

import React, { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { collection, getDocs, query, where } from "firebase/firestore";
import {
  AlertCircle,
  ArrowRight,
  BarChart3,
  Eye,
  EyeOff,
  Leaf,
  Loader2,
  Lock,
  Recycle,
  ShieldCheck,
  User,
  Wallet,
} from "lucide-react";
import { COLLECTIONS, db } from "@/lib/firebase";
import { hashPassword } from "@/lib/crypto";
import { getSession, saveSession } from "@/lib/auth";
import { seedInitialData } from "@/lib/seed";
import { useToast } from "@/components/ToastProvider";
import type { Pengguna, SessionUser } from "@/types";

export default function LoginPage() {
  const router = useRouter();
  const toast = useToast();

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [rememberSession, setRememberSession] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const seedPromiseRef = useRef<Promise<unknown> | null>(null);

  useEffect(() => {
    const existing = getSession();
    if (existing) {
      router.replace(
        existing.role === "admin" ? "/admin/dashboard" : "/nasabah"
      );
      return;
    }

    // Run auto-seed silently in background without rendering technical status in UI
    seedPromiseRef.current = seedInitialData().catch((err) => {
      console.error("Background auto-seed error:", err);
    });
  }, [router]);

  const handleForgotAccess = () => {
    toast.info(
      "Silakan hubungi Admin/Pengurus Bank Sampah untuk bantuan reset password."
    );
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (isSubmitting) return;

    setErrorMessage("");
    const cleanUsername = username.trim().toLowerCase();
    const rawPassword = password;

    if (!cleanUsername || !rawPassword.trim()) {
      const msg = "Username dan password wajib diisi!";
      setErrorMessage(msg);
      toast.error(msg);
      return;
    }

    setIsSubmitting(true);
    try {
      if (seedPromiseRef.current) {
        await seedPromiseRef.current;
      }

      const penggunaRef = collection(db, COLLECTIONS.PENGGUNA);
      const q = query(penggunaRef, where("username", "==", cleanUsername));
      const snap = await getDocs(q);

      if (snap.empty) {
        const msg = "Username atau password salah!";
        setErrorMessage(msg);
        toast.error(msg);
        return;
      }

      const hashedInput = await hashPassword(rawPassword);
      const matchedDoc = snap.docs.find((d) => {
        const data = d.data() as Omit<Pengguna, "id">;
        return data.password === hashedInput;
      });

      if (!matchedDoc) {
        const msg = "Username atau password salah!";
        setErrorMessage(msg);
        toast.error(msg);
        return;
      }

      const userData = matchedDoc.data() as Omit<Pengguna, "id">;
      const sessionUser: SessionUser = {
        id: matchedDoc.id,
        kode_nasabah: userData.kode_nasabah,
        nama: userData.nama,
        username: userData.username,
        role: userData.role,
        no_telepon: userData.no_telepon,
        alamat: userData.alamat,
      };

      saveSession(sessionUser);
      toast.success(`Selamat datang kembali, ${sessionUser.nama}!`);
      router.replace(
        sessionUser.role === "admin" ? "/admin/dashboard" : "/nasabah"
      );
    } catch (err) {
      console.error("Login error:", err);
      const msg =
        "Gagal memverifikasi akun. Periksa koneksi internet Anda lalu coba kembali.";
      setErrorMessage(msg);
      toast.error(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F6F5F0] flex flex-col">
      {/* Top Header Backdrop — Deep Forest Pine (#0E3A2A) */}
      <header className="relative h-[38vh] min-h-[280px] max-h-[360px] w-full overflow-hidden bg-[#0E3A2A] flex flex-col items-center justify-center px-4 pb-16 text-center">
        {/* Soft Radial Glow centered behind logo */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "radial-gradient(circle at 50% 42%, rgba(255, 255, 255, 0.13) 0%, rgba(21, 94, 68, 0.18) 32%, rgba(14, 58, 42, 0) 68%)",
          }}
        />

        {/* Subtle Curved Geometric Line Pattern SVG */}
        <svg
          aria-hidden="true"
          viewBox="0 0 1440 420"
          fill="none"
          preserveAspectRatio="xMidYMid slice"
          className="pointer-events-none absolute inset-0 h-full w-full opacity-[0.07]"
        >
          <path
            d="M-120 340 C 180 120, 480 420, 780 210 C 1040 30, 1280 260, 1560 90"
            stroke="#FFFFFF"
            strokeWidth="1.5"
          />
          <path
            d="M-120 260 C 210 60, 520 360, 820 160 C 1090 -20, 1300 200, 1560 40"
            stroke="#FFFFFF"
            strokeWidth="1.2"
          />
          <path
            d="M-80 410 C 260 220, 560 440, 880 260 C 1140 110, 1340 300, 1560 170"
            stroke="#FFFFFF"
            strokeWidth="1.2"
          />
          <circle
            cx="720"
            cy="155"
            r="210"
            stroke="#FFFFFF"
            strokeWidth="1"
            strokeDasharray="6 8"
          />
          <circle cx="720" cy="155" r="310" stroke="#FFFFFF" strokeWidth="1" />
        </svg>

        {/* Centered Brand Emblem & Titles */}
        <div className="relative z-10 flex flex-col items-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white/10 border border-white/20 backdrop-blur-sm shadow-[0_8px_24px_rgba(0,0,0,0.12)]">
            <Leaf className="h-7 w-7 text-white" strokeWidth={1.85} />
          </div>
          <h1 className="mt-4 text-2xl sm:text-3xl font-bold tracking-tight text-white">
            Hijau Lestari
          </h1>
          <p className="mt-1.5 text-[11px] font-medium tracking-[0.2em] text-emerald-100/75 uppercase">
            SISTEM INFORMASI BANK SAMPAH DIGITAL
          </p>
        </div>
      </header>

      {/* Bottom Ivory Canvas + Floating Login Card */}
      <main className="flex flex-1 flex-col items-center px-4 pb-10">
        <div className="max-w-[440px] w-full mx-auto -mt-20 relative z-10 rounded-2xl border border-[#E5E3DC] bg-white p-7 sm:p-8 shadow-[0_12px_32px_rgba(14,58,42,0.08)]">
          <div className="text-center">
            <h2 className="text-xl font-bold tracking-tight text-[#171816]">
              Masuk ke Akun Anda
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-[#5E645F]">
              Kelola setoran sampah dan pantau tabungan secara transparan.
            </p>
          </div>

          {/* Inline Error Alert */}
          {errorMessage && (
            <div
              role="alert"
              className="mt-5 flex items-start gap-2.5 rounded-xl border border-[#A84420]/30 bg-[#FBF0EC] px-3.5 py-3 text-sm font-medium text-[#A84420]"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#A84420]" />
              <span>{errorMessage}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-4" noValidate>
            {/* Username Field */}
            <div>
              <label
                htmlFor="login-username"
                className="mb-1.5 block text-xs font-semibold text-[#171816]"
              >
                Username
              </label>
              <div className="relative">
                <User className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#5E645F]" />
                <input
                  id="login-username"
                  type="text"
                  autoComplete="username"
                  value={username}
                  onChange={(e) => {
                    setUsername(e.target.value);
                    if (errorMessage) setErrorMessage("");
                  }}
                  placeholder="Masukkan username Anda"
                  disabled={isSubmitting}
                  className="w-full rounded-xl border border-[#DDD9CE] bg-white py-2.5 pr-4 pl-10 text-sm text-[#171816] placeholder:text-[#5E645F]/60 transition-all focus:border-[#155E44] focus:outline-none focus:ring-3 focus:ring-[#155E44]/15 disabled:opacity-60"
                />
              </div>
            </div>

            {/* Password Field */}
            <div>
              <label
                htmlFor="login-password"
                className="mb-1.5 block text-xs font-semibold text-[#171816]"
              >
                Password
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#5E645F]" />
                <input
                  id="login-password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (errorMessage) setErrorMessage("");
                  }}
                  placeholder="Masukkan password Anda"
                  disabled={isSubmitting}
                  className="w-full rounded-xl border border-[#DDD9CE] bg-white py-2.5 pr-11 pl-10 text-sm text-[#171816] placeholder:text-[#5E645F]/60 transition-all focus:border-[#155E44] focus:outline-none focus:ring-3 focus:ring-[#155E44]/15 disabled:opacity-60"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={
                    showPassword
                      ? "Sembunyikan password"
                      : "Tampilkan password"
                  }
                  className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-lg p-1.5 text-[#5E645F] transition-colors hover:bg-[#F6F5F0] hover:text-[#171816] cursor-pointer"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>

            {/* Remember Session & Forgot Access Row */}
            <div className="flex items-center justify-between gap-2 pt-0.5">
              <label
                htmlFor="remember-session"
                className="inline-flex items-center gap-2 text-xs font-medium text-[#5E645F] select-none cursor-pointer"
              >
                <input
                  id="remember-session"
                  type="checkbox"
                  checked={rememberSession}
                  onChange={(e) => setRememberSession(e.target.checked)}
                  className="h-3.5 w-3.5 rounded border-[#DDD9CE] accent-[#155E44] cursor-pointer"
                />
                <span>Ingat sesi saya</span>
              </label>

              <button
                type="button"
                onClick={handleForgotAccess}
                className="text-xs font-semibold text-[#155E44] transition-colors hover:text-[#104935] hover:underline cursor-pointer"
              >
                Lupa akses?
              </button>
            </div>

            {/* Submit Button */}
            <button
              type="submit"
              disabled={isSubmitting}
              className="mt-1 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#155E44] px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#104935] active:scale-[0.995] disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Memverifikasi...</span>
                </>
              ) : (
                <>
                  <span>Masuk ke Sistem</span>
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </form>

          {/* Bottom Divider & Verification Note */}
          <div className="mt-6 border-t border-[#E5E3DC] pt-4">
            <div className="flex items-center justify-center gap-2 text-xs text-[#5E645F]">
              <ShieldCheck className="h-4 w-4 shrink-0 text-[#155E44]" />
              <span>Akses terverifikasi untuk Pengurus &amp; Nasabah</span>
            </div>
          </div>
        </div>

        {/* 3 Minimalist Feature Pill Badges */}
        <div className="mt-7 flex flex-wrap items-center justify-center gap-2.5 max-w-xl">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E5E3DC] bg-white px-3.5 py-1.5 text-xs font-medium text-[#171816] shadow-[0_1px_2px_rgba(14,58,42,0.03)]">
            <Recycle className="h-3.5 w-3.5 text-[#155E44]" />
            <span>Setor Sampah Otomatis</span>
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E5E3DC] bg-white px-3.5 py-1.5 text-xs font-medium text-[#171816] shadow-[0_1px_2px_rgba(14,58,42,0.03)]">
            <Wallet className="h-3.5 w-3.5 text-[#155E44]" />
            <span>Tabungan Real-Time</span>
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E5E3DC] bg-white px-3.5 py-1.5 text-xs font-medium text-[#171816] shadow-[0_1px_2px_rgba(14,58,42,0.03)]">
            <BarChart3 className="h-3.5 w-3.5 text-[#155E44]" />
            <span>Laporan Periodik</span>
          </span>
        </div>

        {/* Footer */}
        <footer className="mt-auto pt-8 text-center text-xs text-[#5E645F]">
          © 2026 Bank Sampah Hijau Lestari
        </footer>
      </main>
    </div>
  );
}

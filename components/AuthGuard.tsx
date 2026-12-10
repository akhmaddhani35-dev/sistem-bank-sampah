"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Leaf, Loader2 } from "lucide-react";
import { AUTH_CHANGE_EVENT, getSession } from "@/lib/auth";
import { AdminSidebar, Navbar } from "@/components/Navbar";
import type { SessionUser, UserRole } from "@/types";

interface AuthContextValue {
  user: SessionUser;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function useAuth(): SessionUser {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth harus digunakan di dalam AuthGuard.");
  }
  return ctx.user;
}

interface AuthGuardProps {
  allowedRole: UserRole;
  children: React.ReactNode;
}

export function AuthGuard({ allowedRole, children }: AuthGuardProps) {
  const router = useRouter();
  const [user, setUser] = useState<SessionUser | null>(null);
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    const verify = () => {
      const session = getSession();
      if (!session) {
        setUser(null);
        setChecked(true);
        router.replace("/");
        return;
      }

      if (session.role !== allowedRole) {
        setUser(null);
        setChecked(true);
        router.replace(
          session.role === "admin" ? "/admin/dashboard" : "/nasabah"
        );
        return;
      }

      setUser(session);
      setChecked(true);
    };

    verify();

    window.addEventListener("storage", verify);
    window.addEventListener(AUTH_CHANGE_EVENT, verify);
    return () => {
      window.removeEventListener("storage", verify);
      window.removeEventListener(AUTH_CHANGE_EVENT, verify);
    };
  }, [allowedRole, router]);

  if (!checked || !user) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#F6F5F0] p-6">
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-[#E5E3DC] bg-white px-8 py-7 shadow-[0_1px_3px_rgba(14,58,42,0.04)]">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#0E3A2A] text-white">
            <Leaf className="h-6 w-6" />
          </div>
          <div className="flex items-center gap-2 text-sm font-semibold text-[#171816]">
            <Loader2 className="h-4 w-4 animate-spin text-[#155E44]" />
            <span>Memverifikasi sesi pengguna...</span>
          </div>
        </div>
      </div>
    );
  }

  // Admin Layout: Fixed Left Sidebar (#0E3A2A) + Warm Ivory Canvas (#F6F5F0)
  if (allowedRole === "admin") {
    return (
      <AuthContext.Provider value={{ user }}>
        <div className="min-h-screen bg-[#F6F5F0] flex flex-col">
          <AdminSidebar user={user} />
          <div className="flex flex-1 flex-col lg:pl-64">
            <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
              {children}
            </main>
            <footer className="mt-auto border-t border-[#E5E3DC] px-4 py-4 text-center text-xs text-[#5E645F] print:hidden">
              © 2026 Bank Sampah Hijau Lestari — Sistem Informasi Bank Sampah
              Digital
            </footer>
          </div>
        </div>
      </AuthContext.Provider>
    );
  }

  // Nasabah Layout: Clean White Sticky Top Navbar + Warm Ivory Canvas (#F6F5F0)
  return (
    <AuthContext.Provider value={{ user }}>
      <div className="flex min-h-screen flex-col bg-[#F6F5F0]">
        <Navbar user={user} />
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          {children}
        </main>
        <footer className="mt-auto border-t border-[#E5E3DC] bg-white/60 py-4 text-center text-xs text-[#5E645F] print:hidden">
          © 2026 Bank Sampah Hijau Lestari — Sistem Informasi Bank Sampah
          Digital
        </footer>
      </div>
    </AuthContext.Provider>
  );
}

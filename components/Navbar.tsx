"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ArrowDownToLine,
  ArrowUpFromLine,
  BarChart3,
  History,
  LayoutDashboard,
  Leaf,
  LogOut,
  Menu,
  Package,
  Users,
  Wallet,
  X,
} from "lucide-react";
import { clearSession } from "@/lib/auth";
import { useToast } from "@/components/ToastProvider";
import type { SessionUser } from "@/types";

interface NavItem {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

const ADMIN_NAV_ITEMS: NavItem[] = [
  { href: "/admin/dashboard", label: "Dasbor", icon: LayoutDashboard },
  { href: "/admin/sampah", label: "Jenis Sampah", icon: Package },
  { href: "/admin/nasabah", label: "Data Nasabah", icon: Users },
  { href: "/admin/setor", label: "Setor Sampah", icon: ArrowDownToLine },
  { href: "/admin/tarik", label: "Tarik Saldo", icon: ArrowUpFromLine },
  { href: "/admin/laporan", label: "Laporan", icon: BarChart3 },
];

const NASABAH_NAV_ITEMS: NavItem[] = [
  { href: "/nasabah", label: "Dasbor & Katalog", icon: Wallet },
  { href: "/nasabah/riwayat", label: "Riwayat Transaksi", icon: History },
];

/**
 * Admin Navigation: Fixed left Deep Forest Pine (#0E3A2A) sidebar on desktop,
 * collapsible #0E3A2A top header + drawer on mobile.
 */
export function AdminSidebar({ user }: { user: SessionUser }) {
  const pathname = usePathname();
  const router = useRouter();
  const toast = useToast();
  const [mobileOpen, setMobileOpen] = useState(false);

  const isActive = (href: string) =>
    pathname === href || pathname.startsWith(`${href}/`);

  const handleLogout = () => {
    clearSession();
    setMobileOpen(false);
    toast.info("Anda telah keluar dari sistem.");
    router.replace("/");
  };

  return (
    <>
      {/* Desktop Fixed Left Sidebar */}
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-40 lg:flex lg:w-64 lg:flex-col bg-[#0E3A2A] text-white border-r border-white/10 print:hidden">
        {/* Brand Header (Frosted Glass matching Login) */}
        <div className="flex items-center gap-3 px-5 py-5 border-b border-white/10">
          <Link
            href="/admin/dashboard"
            className="flex items-center gap-3 group min-w-0"
          >
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/10 border border-white/20 backdrop-blur-sm text-white transition-colors group-hover:bg-white/15">
              <Leaf className="h-5 w-5" />
            </div>
            <div className="min-w-0 leading-tight">
              <p className="truncate text-base font-bold tracking-tight text-white">
                Hijau Lestari
              </p>
              <p className="truncate text-[10px] font-medium tracking-[0.14em] text-emerald-100/70 uppercase">
                Bank Sampah Digital
              </p>
            </div>
          </Link>
        </div>

        {/* Navigation Links */}
        <div className="flex-1 overflow-y-auto px-3.5 py-5">
          <p className="px-3 mb-2.5 text-[10px] font-semibold tracking-[0.16em] text-emerald-100/50 uppercase">
            Menu Pengurus
          </p>
          <nav aria-label="Navigasi Admin" className="space-y-1">
            {ADMIN_NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = isActive(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm transition-all ${
                    active
                      ? "bg-white/15 text-white font-medium border border-white/10"
                      : "text-emerald-50/75 font-normal border border-transparent hover:bg-white/[0.07] hover:text-white"
                  }`}
                >
                  <Icon
                    className={`h-4 w-4 shrink-0 ${
                      active ? "text-white" : "text-emerald-100/65"
                    }`}
                  />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>
        </div>

        {/* Bottom Admin Info & Logout */}
        <div className="border-t border-white/10 p-4 space-y-3">
          <div className="rounded-xl bg-white/[0.06] border border-white/10 px-3.5 py-3">
            <div className="flex items-center justify-between gap-2">
              <p className="truncate text-sm font-semibold text-white">
                {user.nama}
              </p>
              <span className="shrink-0 rounded-full bg-white/15 px-2 py-0.5 text-[9px] font-bold tracking-wider text-emerald-100 uppercase">
                ADMIN
              </span>
            </div>
            <p className="mt-0.5 truncate font-mono text-[11px] text-emerald-100/65">
              @{user.username}
            </p>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/[0.07] px-3.5 py-2.5 text-xs font-semibold text-white/90 transition-colors hover:border-[#A84420] hover:bg-[#A84420] hover:text-white cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Logout</span>
          </button>
        </div>
      </aside>

      {/* Mobile Top Header & Drawer */}
      <header className="sticky top-0 z-40 lg:hidden bg-[#0E3A2A] text-white border-b border-white/10 print:hidden">
        <div className="flex h-15 items-center justify-between px-4">
          <Link
            href="/admin/dashboard"
            onClick={() => setMobileOpen(false)}
            className="flex items-center gap-2.5"
          >
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/10 border border-white/20 backdrop-blur-sm">
              <Leaf className="h-4 w-4 text-white" />
            </div>
            <div className="leading-tight">
              <p className="text-sm font-bold tracking-tight text-white">
                Hijau Lestari
              </p>
              <p className="text-[10px] tracking-[0.12em] text-emerald-100/70 uppercase">
                Panel Admin
              </p>
            </div>
          </Link>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={mobileOpen ? "Tutup menu" : "Buka menu"}
            className="inline-flex items-center justify-center rounded-xl border border-white/15 bg-white/10 p-2 text-white transition-colors hover:bg-white/15 cursor-pointer"
          >
            {mobileOpen ? (
              <X className="h-5 w-5" />
            ) : (
              <Menu className="h-5 w-5" />
            )}
          </button>
        </div>

        {mobileOpen && (
          <div className="border-t border-white/10 bg-[#0E3A2A] px-4 py-4 space-y-3">
            <div className="flex items-center justify-between rounded-xl border border-white/10 bg-white/[0.06] px-3.5 py-2.5">
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-white">
                  {user.nama}
                </p>
                <p className="font-mono text-[11px] text-emerald-100/65">
                  @{user.username}
                </p>
              </div>
              <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-[10px] font-bold tracking-wider text-emerald-100 uppercase">
                ADMIN
              </span>
            </div>

            <nav className="grid grid-cols-1 gap-1 sm:grid-cols-2">
              {ADMIN_NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = isActive(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileOpen(false)}
                    className={`flex items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-sm transition-colors ${
                      active
                        ? "bg-white/15 text-white font-medium border border-white/10"
                        : "text-emerald-50/80 hover:bg-white/[0.08] hover:text-white"
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </nav>

            <div className="border-t border-white/10 pt-3">
              <button
                type="button"
                onClick={handleLogout}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#A84420] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#8C3618] cursor-pointer"
              >
                <LogOut className="h-4 w-4" />
                <span>Logout</span>
              </button>
            </div>
          </div>
        )}
      </header>
    </>
  );
}

/**
 * Nasabah Navigation: Clean white sticky top bar with #0E3A2A square emblem,
 * 2 simple tabs, customer name badge, and Logout button.
 */
export function Navbar({ user }: { user: SessionUser }) {
  const pathname = usePathname();
  const router = useRouter();
  const toast = useToast();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleLogout = () => {
    clearSession();
    setMobileOpen(false);
    toast.info("Anda telah keluar dari sistem.");
    router.replace("/");
  };

  const isActive = (href: string) => {
    if (href === "/nasabah") {
      return pathname === "/nasabah";
    }
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  return (
    <header className="sticky top-0 z-40 border-b border-[#E5E3DC] bg-white/95 backdrop-blur-sm print:hidden">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="flex h-16 items-center justify-between gap-4">
          {/* Brand Logo */}
          <Link
            href="/nasabah"
            className="flex shrink-0 items-center gap-2.5 group"
            onClick={() => setMobileOpen(false)}
          >
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#0E3A2A] text-white transition-colors group-hover:bg-[#155E44]">
              <Leaf className="h-4 w-4" />
            </div>
            <div className="leading-tight">
              <p className="text-sm font-bold tracking-tight text-[#171816] sm:text-base">
                Hijau Lestari
              </p>
              <p className="text-[10px] font-medium tracking-[0.12em] text-[#5E645F] uppercase">
                Portal Nasabah
              </p>
            </div>
          </Link>

          {/* Desktop 2-Tab Navigation */}
          <nav
            aria-label="Navigasi Nasabah"
            className="hidden md:flex items-center gap-1.5"
          >
            {NASABAH_NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = isActive(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold transition-all ${
                    active
                      ? "bg-[#E8F2EE] text-[#0E3A2A] border border-[#C7DDD4]"
                      : "text-[#5E645F] border border-transparent hover:bg-[#F6F5F0] hover:text-[#171816]"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>

          {/* Right Side: Customer Badge & Logout */}
          <div className="flex items-center gap-2.5">
            <div className="hidden sm:flex items-center gap-2 rounded-full border border-[#E5E3DC] bg-[#F6F5F0] py-1 pl-1.5 pr-3">
              <span className="inline-flex items-center rounded-full bg-[#E8F2EE] px-2.5 py-0.5 font-mono text-[10px] font-bold text-[#0E3A2A]">
                {user.kode_nasabah || "NASABAH"}
              </span>
              <span className="max-w-[150px] truncate text-xs font-semibold text-[#171816]">
                {user.nama}
              </span>
            </div>

            <button
              type="button"
              onClick={handleLogout}
              className="hidden sm:inline-flex items-center gap-1.5 rounded-xl border border-[#E5E3DC] bg-white px-3 py-2 text-xs font-semibold text-[#171816] transition-colors hover:border-[#A84420]/35 hover:bg-[#FBF0EC] hover:text-[#A84420] cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Logout</span>
            </button>

            <button
              type="button"
              onClick={() => setMobileOpen((prev) => !prev)}
              aria-label={mobileOpen ? "Tutup menu" : "Buka menu"}
              className="inline-flex md:hidden items-center justify-center rounded-xl border border-[#E5E3DC] bg-white p-2 text-[#171816] hover:bg-[#F6F5F0] cursor-pointer"
            >
              {mobileOpen ? (
                <X className="h-5 w-5" />
              ) : (
                <Menu className="h-5 w-5" />
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="border-t border-[#E5E3DC] bg-white md:hidden">
          <div className="mx-auto max-w-6xl space-y-3 px-4 py-3.5">
            <div className="flex items-center justify-between rounded-xl border border-[#E5E3DC] bg-[#F6F5F0] px-3.5 py-2.5 sm:hidden">
              <div className="min-w-0">
                <p className="truncate text-sm font-bold text-[#171816]">
                  {user.nama}
                </p>
                <p className="font-mono text-xs text-[#5E645F]">
                  @{user.username}
                </p>
              </div>
              <span className="rounded-full bg-[#E8F2EE] px-2.5 py-0.5 font-mono text-[10px] font-bold text-[#0E3A2A]">
                {user.kode_nasabah || "NASABAH"}
              </span>
            </div>

            <nav className="grid grid-cols-1 gap-1.5">
              {NASABAH_NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = isActive(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileOpen(false)}
                    className={`flex items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition-colors ${
                      active
                        ? "bg-[#E8F2EE] text-[#0E3A2A] border border-[#C7DDD4]"
                        : "text-[#5E645F] hover:bg-[#F6F5F0] hover:text-[#171816]"
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </nav>

            <div className="border-t border-[#E5E3DC] pt-2.5 sm:hidden">
              <button
                type="button"
                onClick={handleLogout}
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#A84420]/25 bg-[#FBF0EC] px-4 py-2.5 text-sm font-semibold text-[#A84420] hover:bg-[#A84420] hover:text-white cursor-pointer"
              >
                <LogOut className="h-4 w-4" />
                <span>Logout</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}

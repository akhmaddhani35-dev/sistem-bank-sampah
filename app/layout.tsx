import type { Metadata } from "next";
import { JetBrains_Mono, Plus_Jakarta_Sans } from "next/font/google";
import { ToastProvider } from "@/components/ToastProvider";
import "./globals.css";

const plusJakartaSans = Plus_Jakarta_Sans({
  variable: "--font-plus-jakarta",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains-mono",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

export const metadata: Metadata = {
  title: "Bank Sampah Hijau Lestari — Sistem Informasi Bank Sampah Digital",
  description:
    "Aplikasi pengelolaan transaksi setor sampah, tabungan saldo nasabah, penarikan tunai, dan laporan analitik Bank Sampah Hijau Lestari.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="id"
      className={`${plusJakartaSans.variable} ${jetbrainsMono.variable} h-full antialiased`}
    >
      <body className="min-h-full bg-[#F6F5F0] text-[#171816] font-sans flex flex-col selection:bg-[#E8F2EE] selection:text-[#0E3A2A]">
        <ToastProvider>
          <div id="app-root" className="min-h-screen flex flex-col">
            {children}
          </div>
        </ToastProvider>
      </body>
    </html>
  );
}

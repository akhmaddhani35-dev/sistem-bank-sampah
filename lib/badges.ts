import type { KategoriSampah } from "@/types";

export const KATEGORI_BADGE_STYLES: Record<
  KategoriSampah,
  { bg: string; text: string; border: string; dot: string }
> = {
  Plastik: {
    bg: "bg-[#EDF2F4]",
    text: "text-[#2A4B5C]",
    border: "border-[#D4E0E6]",
    dot: "bg-[#2A4B5C]",
  },
  Kertas: {
    bg: "bg-[#F5F0E4]",
    text: "text-[#6D5223]",
    border: "border-[#E3D8BF]",
    dot: "bg-[#8A6A30]",
  },
  Logam: {
    bg: "bg-[#EFEFEA]",
    text: "text-[#3D423E]",
    border: "border-[#D9D9D2]",
    dot: "bg-[#5E645F]",
  },
  Kaca: {
    bg: "bg-[#E8F2EE]",
    text: "text-[#0E3A2A]",
    border: "border-[#C7DDD4]",
    dot: "bg-[#155E44]",
  },
  Lainnya: {
    bg: "bg-[#F3EEF4]",
    text: "text-[#58415E]",
    border: "border-[#DFD5E2]",
    dot: "bg-[#6F5475]",
  },
};

export function getKategoriBadgeClass(kategori: KategoriSampah): string {
  const s = KATEGORI_BADGE_STYLES[kategori] ?? KATEGORI_BADGE_STYLES.Lainnya;
  return `${s.bg} ${s.text} ${s.border}`;
}

export function getKategoriDotClass(kategori: KategoriSampah): string {
  const s = KATEGORI_BADGE_STYLES[kategori] ?? KATEGORI_BADGE_STYLES.Lainnya;
  return s.dot;
}

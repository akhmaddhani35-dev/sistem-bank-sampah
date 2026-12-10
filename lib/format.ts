/**
 * Formatting & transaction utility helpers for Sistem Bank Sampah Hijau Lestari.
 */

export function formatRupiah(amount: number): string {
  const safeValue = Number.isFinite(amount) ? Math.round(amount) : 0;
  const isNegative = safeValue < 0;
  const formatted = Math.abs(safeValue).toLocaleString("id-ID");
  return `${isNegative ? "-" : ""}Rp${formatted}`;
}

export function formatAngka(value: number, maxFractionDigits = 2): string {
  const safeValue = Number.isFinite(value) ? value : 0;
  return safeValue.toLocaleString("id-ID", {
    minimumFractionDigits: 0,
    maximumFractionDigits: maxFractionDigits,
  });
}

export function roundDecimal(value: number, decimals = 2): number {
  const factor = Math.pow(10, decimals);
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

export function toDate(input: unknown): Date {
  if (!input) return new Date(0);
  if (input instanceof Date) return input;
  if (typeof input === "string" || typeof input === "number") {
    const parsed = new Date(input);
    return Number.isNaN(parsed.getTime()) ? new Date(0) : parsed;
  }
  if (typeof input === "object" && input !== null) {
    const maybeTimestamp = input as {
      toDate?: () => Date;
      seconds?: number;
      nanoseconds?: number;
    };
    if (typeof maybeTimestamp.toDate === "function") {
      return maybeTimestamp.toDate();
    }
    if (typeof maybeTimestamp.seconds === "number") {
      return new Date(maybeTimestamp.seconds * 1000);
    }
  }
  return new Date(0);
}

export function normalizeDateIso(input: unknown): string {
  const d = toDate(input);
  if (d.getTime() === 0) return "";
  return d.toISOString();
}

export function formatTanggalWaktu(input: unknown): string {
  const date = toDate(input);
  if (date.getTime() === 0) return "-";
  const tanggal = date.toLocaleDateString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
  const waktu = date.toLocaleTimeString("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
  return `${tanggal}, ${waktu}`;
}

export function formatTanggal(input: unknown): string {
  const date = toDate(input);
  if (date.getTime() === 0) return "-";
  return date.toLocaleDateString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export function toLocalDateInputValue(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function getTodayDateInput(): string {
  return toLocalDateInputValue(new Date());
}

export function getDaysAgoDateInput(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return toLocalDateInputValue(d);
}

/**
 * Filter date client-side using local calendar day bounds so Firestore never requires composite indexes.
 */
export function isWithinDateRange(
  input: unknown,
  startDateStr: string,
  endDateStr: string
): boolean {
  const date = toDate(input);
  if (date.getTime() === 0) return false;
  const targetDay = toLocalDateInputValue(date);

  if (startDateStr && targetDay < startDateStr) {
    return false;
  }
  if (endDateStr && targetDay > endDateStr) {
    return false;
  }
  return true;
}

/**
 * Generates unique transaction numbers STR-YYYYMMDD-XXXX or TRK-YYYYMMDD-XXXX (BR-10).
 */
export function generateNoTransaksi(
  prefix: "STR" | "TRK",
  date: Date = new Date()
): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  let randomNum: number;
  if (
    typeof globalThis !== "undefined" &&
    globalThis.crypto &&
    typeof globalThis.crypto.getRandomValues === "function"
  ) {
    const arr = new Uint32Array(1);
    globalThis.crypto.getRandomValues(arr);
    randomNum = arr[0] % 10000;
  } else {
    randomNum = Math.floor(Math.random() * 10000);
  }

  const suffix = String(randomNum).padStart(4, "0");
  return `${prefix}-${year}${month}${day}-${suffix}`;
}


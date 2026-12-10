import type { SessionUser } from "@/types";

export const SESSION_STORAGE_KEY = "hijau_lestari_session_v1";
export const AUTH_CHANGE_EVENT = "hijau-lestari-auth-change";

export function getSession(): SessionUser | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SessionUser>;
    if (
      !parsed ||
      typeof parsed.id !== "string" ||
      typeof parsed.username !== "string" ||
      (parsed.role !== "admin" && parsed.role !== "nasabah")
    ) {
      return null;
    }
    return {
      id: parsed.id,
      kode_nasabah: parsed.kode_nasabah,
      nama: parsed.nama ?? parsed.username,
      username: parsed.username,
      role: parsed.role,
      no_telepon: parsed.no_telepon,
      alamat: parsed.alamat,
    };
  } catch {
    return null;
  }
}

export function saveSession(user: SessionUser): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(user));
  window.dispatchEvent(new Event(AUTH_CHANGE_EVENT));
}

export function clearSession(): void {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(SESSION_STORAGE_KEY);
  window.dispatchEvent(new Event(AUTH_CHANGE_EVENT));
}


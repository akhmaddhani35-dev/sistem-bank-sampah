"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
} from "react";
import { CheckCircle2, Info, X, XCircle } from "lucide-react";

type ToastType = "success" | "error" | "info";

interface ToastItem {
  id: number;
  type: ToastType;
  message: string;
}

interface ToastContextValue {
  showToast: (type: ToastType, message: string) => void;
  success: (message: string) => void;
  error: (message: string) => void;
  info: (message: string) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const nextIdRef = useRef(1);

  const dismiss = useCallback((id: number) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const showToast = useCallback(
    (type: ToastType, message: string) => {
      const id = nextIdRef.current++;
      setToasts((prev) => [...prev.slice(-3), { id, type, message }]);
      window.setTimeout(() => {
        dismiss(id);
      }, 4200);
    },
    [dismiss]
  );

  const value = useMemo<ToastContextValue>(
    () => ({
      showToast,
      success: (message: string) => showToast("success", message),
      error: (message: string) => showToast("error", message),
      info: (message: string) => showToast("info", message),
    }),
    [showToast]
  );

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        aria-live="polite"
        aria-atomic="true"
        className="pointer-events-none fixed top-4 right-4 z-[120] flex w-[calc(100vw-2rem)] max-w-sm flex-col gap-2.5 print:hidden"
      >
        {toasts.map((toast) => {
          const borderClass =
            toast.type === "success"
              ? "border-[#C7DDD4]"
              : toast.type === "error"
                ? "border-[#A84420]/30"
                : "border-[#E5E3DC]";

          const icon =
            toast.type === "success" ? (
              <CheckCircle2 className="h-4 w-4 shrink-0 text-[#155E44]" />
            ) : toast.type === "error" ? (
              <XCircle className="h-4 w-4 shrink-0 text-[#A84420]" />
            ) : (
              <Info className="h-4 w-4 shrink-0 text-[#0E3A2A]" />
            );

          const accentBar =
            toast.type === "success"
              ? "bg-[#155E44]"
              : toast.type === "error"
                ? "bg-[#A84420]"
                : "bg-[#0E3A2A]";

          return (
            <div
              key={toast.id}
              role="status"
              className={`animate-toast-in pointer-events-auto relative flex items-start gap-3 overflow-hidden rounded-xl border bg-white p-3.5 shadow-[0_8px_24px_rgba(14,58,42,0.10)] ${borderClass}`}
            >
              <span
                className={`absolute inset-y-0 left-0 w-1 ${accentBar}`}
                aria-hidden="true"
              />
              <div className="pl-1 pt-0.5">{icon}</div>
              <p className="flex-1 text-sm font-medium leading-snug text-[#171816]">
                {toast.message}
              </p>
              <button
                type="button"
                onClick={() => dismiss(toast.id)}
                aria-label="Tutup notifikasi"
                className="rounded-lg p-1 text-[#5E645F] transition-colors hover:bg-[#F6F5F0] hover:text-[#171816] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error("useToast harus dipanggil di dalam ToastProvider.");
  }
  return ctx;
}

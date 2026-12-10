"use client";

import React, { useEffect } from "react";
import { AlertTriangle, Loader2, X } from "lucide-react";

interface ConfirmModalProps {
  open: boolean;
  title: string;
  description: string;
  itemName?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  loading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmModal({
  open,
  title,
  description,
  itemName,
  confirmLabel = "Ya, Hapus",
  cancelLabel = "Batal",
  loading = false,
  onConfirm,
  onCancel,
}: ConfirmModalProps) {
  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !loading) {
        onCancel();
      }
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [open, loading, onCancel]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#171816]/40 p-4 backdrop-blur-[2px] print:hidden"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-modal-title"
    >
      <div className="animate-modal-pop w-full max-w-md rounded-2xl border border-[#E5E3DC] bg-white p-6 shadow-[0_16px_40px_rgba(14,58,42,0.14)]">
        <div className="flex items-start justify-between gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#A84420]/20 bg-[#FBF0EC] text-[#A84420]">
            <AlertTriangle className="h-5 w-5" />
          </div>
          <button
            type="button"
            disabled={loading}
            onClick={onCancel}
            aria-label="Tutup modal"
            className="rounded-lg p-1.5 text-[#5E645F] transition-colors hover:bg-[#F6F5F0] hover:text-[#171816] disabled:opacity-50 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4">
          <h3
            id="confirm-modal-title"
            className="text-base font-bold text-[#171816]"
          >
            {title}
          </h3>
          <p className="mt-1.5 text-sm leading-relaxed text-[#5E645F]">
            {description}
          </p>
          {itemName && (
            <div className="mt-3.5 rounded-xl border border-[#A84420]/20 bg-[#FBF0EC] px-3.5 py-2.5 text-sm font-semibold text-[#A84420]">
              {itemName}
            </div>
          )}
        </div>

        <div className="mt-6 flex items-center justify-end gap-2.5">
          <button
            type="button"
            disabled={loading}
            onClick={onCancel}
            className="rounded-xl border border-[#E5E3DC] bg-white px-4 py-2.5 text-sm font-semibold text-[#171816] transition-colors hover:bg-[#F6F5F0] disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={onConfirm}
            className="inline-flex items-center gap-2 rounded-xl bg-[#A84420] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#8C3618] disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer"
          >
            {loading && <Loader2 className="h-4 w-4 animate-spin" />}
            <span>{loading ? "Menghapus..." : confirmLabel}</span>
          </button>
        </div>
      </div>
    </div>
  );
}

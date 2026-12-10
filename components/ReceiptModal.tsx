"use client";

import React, { useEffect } from "react";
import { createPortal } from "react-dom";
import { Leaf, Printer, X } from "lucide-react";
import {
  formatAngka,
  formatRupiah,
  formatTanggalWaktu,
} from "@/lib/format";
import type { ReceiptData } from "@/types";

interface ReceiptModalProps {
  receipt: ReceiptData | null;
  onClose: () => void;
}

export function ReceiptModal({ receipt, onClose }: ReceiptModalProps) {
  useEffect(() => {
    if (!receipt) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [receipt, onClose]);

  if (!receipt || typeof document === "undefined") return null;

  const isSetor = receipt.type === "setor";
  const txNo = isSetor
    ? receipt.setoran.no_transaksi
    : receipt.penarikan.no_transaksi;
  const tanggal = isSetor
    ? receipt.setoran.tanggal
    : receipt.penarikan.tanggal;
  const namaNasabah = isSetor
    ? receipt.setoran.nama_nasabah
    : receipt.penarikan.nama_nasabah;
  const kodeNasabah = isSetor
    ? receipt.setoran.kode_nasabah
    : receipt.penarikan.kode_nasabah;
  const namaAdmin = isSetor
    ? receipt.setoran.nama_admin
    : receipt.penarikan.nama_admin;
  const saldoSebelum = isSetor
    ? receipt.setoran.saldo_sebelum
    : receipt.penarikan.saldo_sebelum;
  const saldoSesudah = isSetor
    ? receipt.setoran.saldo_sesudah
    : receipt.penarikan.saldo_sesudah;
  const catatan = isSetor
    ? receipt.setoran.catatan
    : receipt.penarikan.catatan;

  const handlePrint = () => {
    window.print();
  };

  const modalContent = (
    <div
      id="printable-receipt-portal"
      className="fixed inset-0 z-[110] flex items-center justify-center overflow-y-auto bg-[#171816]/45 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="Struk Transaksi"
    >
      <div className="animate-modal-pop my-auto w-full max-w-md overflow-hidden rounded-2xl border border-[#E5E3DC] bg-[#F6F5F0] shadow-[0_20px_48px_rgba(14,58,42,0.18)]">
        {/* Top Modal Header (hidden in print) */}
        <div className="no-print flex items-center justify-between border-b border-[#E5E3DC] bg-white px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <span
              className={`h-2.5 w-2.5 rounded-full ${
                isSetor ? "bg-[#155E44]" : "bg-[#A84420]"
              }`}
            />
            <h3 className="text-sm font-bold text-[#171816]">
              {isSetor
                ? "Struk Bukti Setor Sampah"
                : "Struk Bukti Penarikan Saldo"}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup struk"
            className="rounded-lg p-1.5 text-[#5E645F] transition-colors hover:bg-[#F6F5F0] hover:text-[#171816] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Thermal Receipt Paper */}
        <div className="max-h-[75vh] overflow-y-auto p-4 sm:p-5">
          <div
            id="printable-receipt"
            className="mx-auto w-full max-w-[360px] rounded-xl border border-dashed border-[#C7C4B9] bg-white p-5 text-[#171816] shadow-[0_1px_3px_rgba(14,58,42,0.04)]"
          >
            {/* Brand Header */}
            <div className="text-center">
              <div className="mx-auto mb-2 flex h-10 w-10 items-center justify-center rounded-xl border border-[#C7DDD4] bg-[#E8F2EE] text-[#0E3A2A]">
                <Leaf className="h-5 w-5" />
              </div>
              <h4 className="text-sm font-bold tracking-wide text-[#171816] uppercase">
                Bank Sampah Hijau Lestari
              </h4>
              <p className="text-[11px] text-[#5E645F]">
                Sistem Informasi Bank Sampah Digital
              </p>
              <div
                className={`mt-2.5 inline-flex items-center rounded-full border px-2.5 py-0.5 text-[10px] font-bold tracking-wider uppercase ${
                  isSetor
                    ? "border-[#C7DDD4] bg-[#E8F2EE] text-[#0E3A2A]"
                    : "border-[#A84420]/25 bg-[#FBF0EC] text-[#A84420]"
                }`}
              >
                {isSetor ? "Bukti Setor Sampah" : "Bukti Penarikan Saldo"}
              </div>
            </div>

            <div className="my-3.5 border-t border-dashed border-[#D3CFC4]" />

            {/* Transaction Metadata */}
            <div className="space-y-1.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#5E645F]">No. Transaksi</span>
                <span className="font-mono tabular-nums font-bold text-[#171816]">
                  {txNo}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#5E645F]">Waktu</span>
                <span className="font-mono tabular-nums text-[11px] font-medium text-[#171816]">
                  {formatTanggalWaktu(tanggal)}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#5E645F]">Nasabah</span>
                <span className="text-right font-semibold text-[#171816]">
                  {namaNasabah}{" "}
                  {kodeNasabah ? (
                    <span className="font-mono tabular-nums text-[11px] font-normal text-[#5E645F]">
                      ({kodeNasabah})
                    </span>
                  ) : null}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#5E645F]">Petugas</span>
                <span className="font-medium text-[#171816]">{namaAdmin}</span>
              </div>
            </div>

            <div className="my-3.5 border-t border-dashed border-[#D3CFC4]" />

            {/* Body: Itemized Deposit OR Withdrawal Nominal */}
            {isSetor ? (
              <div>
                <p className="mb-2.5 text-[10px] font-bold tracking-[0.14em] text-[#5E645F] uppercase">
                  Rincian Sampah Disetor
                </p>
                {receipt.items.length === 0 ? (
                  <p className="text-xs italic text-[#5E645F]">
                    Rincian item tidak tersedia.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {receipt.items.map((item, idx) => (
                      <div key={item.id || idx} className="text-xs">
                        <div className="flex items-start justify-between gap-2">
                          <span className="font-semibold text-[#171816]">
                            {item.nama_sampah}
                          </span>
                          <span className="shrink-0 font-mono tabular-nums font-semibold text-[#171816]">
                            {formatRupiah(item.subtotal)}
                          </span>
                        </div>
                        <div className="mt-0.5 flex items-center justify-between font-mono tabular-nums text-[11px] text-[#5E645F]">
                          <span>
                            {item.kode_sampah} • {formatAngka(item.jumlah)}{" "}
                            {item.satuan} × {formatRupiah(item.harga_satuan)}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                <div className="my-3 border-t border-dashed border-[#D3CFC4]" />

                <div className="space-y-1.5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-[#5E645F]">Total Item / Volume</span>
                    <span className="font-mono tabular-nums font-semibold text-[#171816]">
                      {receipt.setoran.jumlah_item} jenis (
                      {formatAngka(receipt.setoran.total_berat)})
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-sm font-bold text-[#0E3A2A]">
                    <span>Total Nilai Setoran</span>
                    <span className="font-mono tabular-nums">
                      +{formatRupiah(receipt.setoran.total_nilai)}
                    </span>
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-2">
                <p className="text-[10px] font-bold tracking-[0.14em] text-[#5E645F] uppercase">
                  Rincian Penarikan Tunai
                </p>
                <div className="flex items-center justify-between rounded-lg border border-[#A84420]/25 bg-[#FBF0EC] px-3 py-2.5 text-sm font-bold text-[#A84420]">
                  <span>Nominal Penarikan</span>
                  <span className="font-mono tabular-nums">
                    -{formatRupiah(receipt.penarikan.nominal)}
                  </span>
                </div>
              </div>
            )}

            {catatan && catatan.trim().length > 0 && (
              <div className="mt-3 rounded-lg border border-[#E5E3DC] bg-[#F6F5F0] px-3 py-2 text-[11px] text-[#5E645F]">
                <span className="font-semibold text-[#171816]">Catatan: </span>
                {catatan}
              </div>
            )}

            <div className="my-3.5 border-t border-dashed border-[#D3CFC4]" />

            {/* Balance Summary Before & After */}
            <div className="space-y-1.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-[#5E645F]">Saldo Sebelum</span>
                <span className="font-mono tabular-nums font-medium text-[#171816]">
                  {formatRupiah(saldoSebelum)}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#5E645F]">
                  {isSetor ? "Penambahan Saldo" : "Pengurangan Saldo"}
                </span>
                <span
                  className={`font-mono tabular-nums font-semibold ${
                    isSetor ? "text-[#155E44]" : "text-[#A84420]"
                  }`}
                >
                  {isSetor
                    ? `+${formatRupiah(receipt.setoran.total_nilai)}`
                    : `-${formatRupiah(receipt.penarikan.nominal)}`}
                </span>
              </div>
              <div className="mt-1 flex items-center justify-between border-t border-[#E5E3DC] pt-2 text-sm font-bold text-[#171816]">
                <span>Saldo Akhir</span>
                <span className="font-mono tabular-nums text-[#0E3A2A]">
                  {formatRupiah(saldoSesudah)}
                </span>
              </div>
            </div>

            <div className="my-3.5 border-t border-dashed border-[#D3CFC4]" />

            <div className="text-center text-[10px] leading-relaxed text-[#5E645F]">
              <p className="font-semibold text-[#171816]">
                Terima kasih telah menjaga bumi bersama Hijau Lestari!
              </p>
              <p>
                Struk ini merupakan bukti transaksi sah yang tersimpan digital.
              </p>
            </div>
          </div>
        </div>

        {/* Bottom Action Buttons (hidden in print) */}
        <div className="no-print flex items-center justify-end gap-2.5 border-t border-[#E5E3DC] bg-white px-5 py-3.5">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-[#E5E3DC] bg-white px-4 py-2.5 text-sm font-semibold text-[#171816] transition-colors hover:bg-[#F6F5F0] cursor-pointer"
          >
            Tutup
          </button>
          <button
            type="button"
            onClick={handlePrint}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold text-white transition-colors cursor-pointer ${
              isSetor
                ? "bg-[#155E44] hover:bg-[#104935]"
                : "bg-[#A84420] hover:bg-[#8C3618]"
            }`}
          >
            <Printer className="h-4 w-4" />
            <span>Cetak Struk</span>
          </button>
        </div>
      </div>
    </div>
  );

  return createPortal(modalContent, document.body);
}

export type UserRole = "admin" | "nasabah";

export type KategoriSampah =
  | "Plastik"
  | "Kertas"
  | "Logam"
  | "Kaca"
  | "Lainnya";

export type SatuanSampah = "kg" | "pcs" | "liter";

export const KATEGORI_LIST: KategoriSampah[] = [
  "Plastik",
  "Kertas",
  "Logam",
  "Kaca",
  "Lainnya",
];

export const SATUAN_LIST: SatuanSampah[] = ["kg", "pcs", "liter"];

export interface Pengguna {
  id: string;
  kode_nasabah?: string;
  nama: string;
  username: string;
  password: string;
  role: UserRole;
  no_telepon?: string;
  alamat?: string;
  saldo: number;
  created_at?: string;
  updated_at?: string;
}

export interface SessionUser {
  id: string;
  kode_nasabah?: string;
  nama: string;
  username: string;
  role: UserRole;
  no_telepon?: string;
  alamat?: string;
}

export interface JenisSampah {
  id: string;
  kode_sampah: string;
  nama_sampah: string;
  kategori: KategoriSampah;
  satuan: SatuanSampah;
  harga_per_satuan: number;
  stok: number;
  created_at?: string;
  updated_at?: string;
}

export interface Setoran {
  id: string;
  no_transaksi: string;
  tanggal: string;
  id_nasabah: string;
  kode_nasabah: string;
  nama_nasabah: string;
  id_admin: string;
  nama_admin: string;
  total_berat: number;
  total_nilai: number;
  saldo_sebelum: number;
  saldo_sesudah: number;
  jumlah_item: number;
  catatan?: string;
}

export interface DetailSetoran {
  id: string;
  id_setoran: string;
  no_transaksi: string;
  tanggal: string;
  id_nasabah: string;
  id_sampah: string;
  kode_sampah: string;
  nama_sampah: string;
  kategori: KategoriSampah;
  satuan: SatuanSampah;
  jumlah: number;
  harga_satuan: number;
  subtotal: number;
}

export interface Penarikan {
  id: string;
  no_transaksi: string;
  tanggal: string;
  id_nasabah: string;
  kode_nasabah: string;
  nama_nasabah: string;
  id_admin: string;
  nama_admin: string;
  nominal: number;
  saldo_sebelum: number;
  saldo_sesudah: number;
  catatan?: string;
}

export interface KeranjangSetorItem {
  id_sampah: string;
  kode_sampah: string;
  nama_sampah: string;
  kategori: KategoriSampah;
  satuan: SatuanSampah;
  harga_satuan: number;
  jumlah: number;
  subtotal: number;
}

export type ReceiptData =
  | {
      type: "setor";
      setoran: Setoran;
      items: DetailSetoran[];
    }
  | {
      type: "tarik";
      penarikan: Penarikan;
    };

export interface CombinedTransaksi {
  id: string;
  no_transaksi: string;
  tanggal: string;
  jenis: "setor" | "tarik";
  id_nasabah: string;
  kode_nasabah: string;
  nama_nasabah: string;
  nama_admin: string;
  nominal: number;
  total_berat?: number;
  jumlah_item?: number;
  catatan?: string;
  rawSetoran?: Setoran;
  rawPenarikan?: Penarikan;
}


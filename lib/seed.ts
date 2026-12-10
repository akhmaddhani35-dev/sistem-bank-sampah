import {
  collection,
  doc,
  getDocs,
  limit,
  query,
  writeBatch,
} from "firebase/firestore";
import { COLLECTIONS, db, isFirebaseConfigured } from "@/lib/firebase";
import { hashPassword } from "@/lib/crypto";
import type { KategoriSampah, SatuanSampah } from "@/types";

export interface SeedResult {
  connected: boolean;
  seededUsers: boolean;
  seededWaste: boolean;
  error?: string;
}

interface InitialWasteSeed {
  docId: string;
  kode_sampah: string;
  nama_sampah: string;
  kategori: KategoriSampah;
  satuan: SatuanSampah;
  harga_per_satuan: number;
  stok: number;
}

const INITIAL_WASTE_TYPES: InitialWasteSeed[] = [
  {
    docId: "seed_smp001",
    kode_sampah: "SMP001",
    nama_sampah: "Botol Plastik PET Bening",
    kategori: "Plastik",
    satuan: "kg",
    harga_per_satuan: 3000,
    stok: 10,
  },
  {
    docId: "seed_smp002",
    kode_sampah: "SMP002",
    nama_sampah: "Kardus Bekas Kering",
    kategori: "Kertas",
    satuan: "kg",
    harga_per_satuan: 2000,
    stok: 5,
  },
  {
    docId: "seed_smp003",
    kode_sampah: "SMP003",
    nama_sampah: "Gelas Plastik PP Bersih",
    kategori: "Plastik",
    satuan: "kg",
    harga_per_satuan: 3500,
    stok: 8,
  },
  {
    docId: "seed_smp004",
    kode_sampah: "SMP004",
    nama_sampah: "Kertas HVS / Buku Bekas",
    kategori: "Kertas",
    satuan: "kg",
    harga_per_satuan: 2500,
    stok: 12,
  },
  {
    docId: "seed_smp005",
    kode_sampah: "SMP005",
    nama_sampah: "Koran Bekas",
    kategori: "Kertas",
    satuan: "kg",
    harga_per_satuan: 2200,
    stok: 6,
  },
  {
    docId: "seed_smp006",
    kode_sampah: "SMP006",
    nama_sampah: "Kaleng Aluminium Minuman",
    kategori: "Logam",
    satuan: "kg",
    harga_per_satuan: 12000,
    stok: 4,
  },
  {
    docId: "seed_smp007",
    kode_sampah: "SMP007",
    nama_sampah: "Besi Tua / Seng Bekas",
    kategori: "Logam",
    satuan: "kg",
    harga_per_satuan: 4500,
    stok: 15,
  },
  {
    docId: "seed_smp008",
    kode_sampah: "SMP008",
    nama_sampah: "Botol Kaca Bening Utuh",
    kategori: "Kaca",
    satuan: "pcs",
    harga_per_satuan: 500,
    stok: 20,
  },
  {
    docId: "seed_smp009",
    kode_sampah: "SMP009",
    nama_sampah: "Plastik HDPE (Botol Sampo/Jerigen)",
    kategori: "Plastik",
    satuan: "kg",
    harga_per_satuan: 4000,
    stok: 7,
  },
  {
    docId: "seed_smp010",
    kode_sampah: "SMP010",
    nama_sampah: "Minyak Jelantah Saring",
    kategori: "Lainnya",
    satuan: "liter",
    harga_per_satuan: 5000,
    stok: 3,
  },
];

let inFlightSeed: Promise<SeedResult> | null = null;

async function runSeed(): Promise<SeedResult> {
  if (!isFirebaseConfigured()) {
    return {
      connected: false,
      seededUsers: false,
      seededWaste: false,
      error: "Konfigurasi environment variable Firebase belum lengkap di .env.local.",
    };
  }

  try {
    const penggunaRef = collection(db, COLLECTIONS.PENGGUNA);
    const sampahRef = collection(db, COLLECTIONS.JENIS_SAMPAH);

    const [penggunaSnap, sampahSnap] = await Promise.all([
      getDocs(query(penggunaRef, limit(1))),
      getDocs(query(sampahRef, limit(1))),
    ]);

    let seededUsers = false;
    let seededWaste = false;
    const now = new Date().toISOString();

    if (penggunaSnap.empty) {
      const [adminHash, sitiHash, budiHash] = await Promise.all([
        hashPassword("admin123"),
        hashPassword("nasabah123"),
        hashPassword("budi123"),
      ]);

      const batch = writeBatch(db);

      batch.set(doc(db, COLLECTIONS.PENGGUNA, "seed_admin"), {
        nama: "Admin Hijau Lestari",
        username: "admin",
        password: adminHash,
        role: "admin",
        saldo: 0,
        created_at: now,
        updated_at: now,
      });

      batch.set(doc(db, COLLECTIONS.PENGGUNA, "seed_nsb001"), {
        kode_nasabah: "NSB001",
        nama: "Siti Aminah",
        username: "siti",
        password: sitiHash,
        role: "nasabah",
        no_telepon: "081234567890",
        alamat: "Jl. Melati No. 5",
        saldo: 50000,
        created_at: now,
        updated_at: now,
      });

      batch.set(doc(db, COLLECTIONS.PENGGUNA, "seed_nsb002"), {
        kode_nasabah: "NSB002",
        nama: "Budi Santoso",
        username: "budi",
        password: budiHash,
        role: "nasabah",
        no_telepon: "085612345678",
        alamat: "Jl. Kenanga No. 12",
        saldo: 0,
        created_at: now,
        updated_at: now,
      });

      await batch.commit();
      seededUsers = true;
    }

    if (sampahSnap.empty) {
      const batch = writeBatch(db);

      for (const item of INITIAL_WASTE_TYPES) {
        batch.set(doc(db, COLLECTIONS.JENIS_SAMPAH, item.docId), {
          kode_sampah: item.kode_sampah,
          nama_sampah: item.nama_sampah,
          kategori: item.kategori,
          satuan: item.satuan,
          harga_per_satuan: item.harga_per_satuan,
          stok: item.stok,
          created_at: now,
          updated_at: now,
        });
      }

      await batch.commit();
      seededWaste = true;
    }

    return {
      connected: true,
      seededUsers,
      seededWaste,
    };
  } catch (err) {
    const message =
      err instanceof Error
        ? err.message
        : "Gagal terhubung ke Firebase Firestore.";
    return {
      connected: false,
      seededUsers: false,
      seededWaste: false,
      error: message,
    };
  }
}

export function seedInitialData(): Promise<SeedResult> {
  if (!inFlightSeed) {
    inFlightSeed = runSeed().finally(() => {
      inFlightSeed = null;
    });
  }
  return inFlightSeed;
}


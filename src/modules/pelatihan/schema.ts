import { z } from "zod";
import { tanggal, teks } from "@/lib/zod";
import { hariIni } from "@/lib/tanggal";
import { LABEL_LEVEL, pilihan, type DefJenis } from "@/modules/validasi/tipe";

export const KATEGORI = {
  INTERNAL: "Pelatihan Internal",
  EKSTERNAL: "Pelatihan Eksternal",
  SERTIFIKASI_KOMPETENSI: "Sertifikasi Kompetensi",
};

export const NAMA_KAMPUS = "Universitas Teknokrat Indonesia";

export const pelatihan: DefJenis = {
  jenis: "PELATIHAN",
  slug: "pelatihan",
  label: "Pelatihan dan Sertifikasi",
  buktiWajib: true,
  isian: [
    { name: "kategori", label: "Kategori", tipe: "pilih", opsi: KATEGORI },
    { name: "nama", label: "Nama atau skema", tipe: "teks" },
    { name: "jenis", label: "Jenis pelatihan", tipe: "teks" },
    { name: "lembaga", label: "Lembaga", tipe: "teks" },
    { name: "level", label: "Level", tipe: "pilih", opsi: LABEL_LEVEL },
    // Disimpan di kolom tanggalMulai; kolom tanggalSelesai tidak lagi diisi.
    { name: "tanggalMulai", label: "Tanggal pelatihan", tipe: "tanggal" },
  ],
  schema: z.object({
    kategori: pilihan("Kategori", KATEGORI),
    nama: teks("Nama atau skema", 200),
    jenis: teks("Jenis pelatihan"),
    lembaga: teks("Lembaga", 200),
    level: pilihan("Level", LABEL_LEVEL),
    tanggalMulai: tanggal("Tanggal pelatihan").refine(
      (d) => d <= hariIni(),
      "Tanggal pelatihan tidak boleh di masa depan.",
    ),
  }),
  judul: (v) => v.nama,
};

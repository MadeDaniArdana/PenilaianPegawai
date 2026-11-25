import { z } from "zod";
import { tanggal, teks } from "@/lib/zod";
import { hariIni, parseTanggal } from "@/lib/tanggal";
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
    { name: "tanggalMulai", label: "Tanggal mulai", tipe: "tanggal" },
    { name: "tanggalSelesai", label: "Tanggal selesai", tipe: "tanggal", opsional: true },
  ],
  schema: z
    .object({
      kategori: pilihan("Kategori", KATEGORI),
      nama: teks("Nama atau skema", 200),
      jenis: teks("Jenis pelatihan"),
      lembaga: teks("Lembaga", 200),
      level: pilihan("Level", LABEL_LEVEL),
      tanggalMulai: tanggal("Tanggal mulai").refine((d) => d <= hariIni(), "Tanggal mulai tidak boleh di masa depan."),
      tanggalSelesai: z.string().transform((v, ctx) => {
        if (!v.trim()) return null;
        const d = parseTanggal(v);
        if (d) return d;
        ctx.addIssue({ code: "custom", message: "Tanggal selesai harus berformat dd/mm/yyyy." });
        return z.NEVER;
      }),
    })
    .refine((v) => !v.tanggalSelesai || v.tanggalSelesai >= v.tanggalMulai, {
      path: ["tanggalSelesai"],
      message: "Tanggal selesai tidak boleh sebelum tanggal mulai.",
    }),
  judul: (v) => v.nama,
};

import { z } from "zod";
import { teks } from "@/lib/zod";
import { LABEL_LEVEL, pilihan, tahun, type DefJenis } from "@/modules/validasi/tipe";

const HASIL = { JUARA: "Juara", PESERTA: "Peserta" };

export const prestasi: DefJenis = {
  jenis: "PRESTASI",
  slug: "prestasi",
  label: "Prestasi",
  buktiWajib: true,
  isian: [
    { name: "nama", label: "Nama kegiatan atau lomba", tipe: "teks" },
    { name: "level", label: "Level", tipe: "pilih", opsi: LABEL_LEVEL },
    { name: "hasil", label: "Hasil", tipe: "pilih", opsi: HASIL },
    { name: "tahun", label: "Tahun", tipe: "angka" },
  ],
  schema: z.object({
    nama: teks("Nama kegiatan atau lomba", 200),
    level: pilihan("Level", LABEL_LEVEL),
    hasil: pilihan("Hasil", HASIL),
    tahun: tahun("Tahun"),
  }),
  judul: (v) => v.nama,
};

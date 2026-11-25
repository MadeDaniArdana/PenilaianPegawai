import { z } from "zod";
import { teks } from "@/lib/zod";
import { pilihan, tahun, type DefJenis } from "@/modules/validasi/tipe";

const PERAN = {
  KETUA: "Ketua",
  WAKIL: "Wakil",
  SEKRETARIS: "Sekretaris",
  BENDAHARA: "Bendahara",
  KOORDINATOR: "Koordinator",
  ANGGOTA: "Anggota",
};

export const organisasi: DefJenis = {
  jenis: "ORGANISASI",
  slug: "organisasi",
  label: "Organisasi dan Kepanitiaan",
  buktiWajib: true,
  isian: [
    { name: "nama", label: "Nama organisasi atau kegiatan", tipe: "teks" },
    { name: "peran", label: "Peran", tipe: "pilih", opsi: PERAN },
    { name: "tahun", label: "Tahun", tipe: "angka" },
  ],
  schema: z.object({
    nama: teks("Nama organisasi atau kegiatan", 200),
    peran: pilihan("Peran", PERAN),
    tahun: tahun("Tahun"),
  }),
  judul: (v) => v.nama,
};

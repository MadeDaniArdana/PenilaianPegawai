import { z } from "zod";
import { JENJANG } from "@/lib/scoring/jenjang";
import { teks } from "@/lib/zod";
import { pilihan, tahun, type DefJenis } from "@/modules/validasi/tipe";

export const pendidikan: DefJenis = {
  jenis: "PENDIDIKAN",
  slug: "pendidikan",
  label: "Pendidikan",
  buktiWajib: true, // ijazah dan transkrip wajib sebelum dikirim untuk validasi
  bukti: [
    { field: "berkas", label: "Ijazah" },
    { field: "berkasTranskrip", label: "Transkrip" },
  ],
  isian: [
    { name: "jenjang", label: "Jenjang", tipe: "pilih", opsi: JENJANG },
    { name: "jurusan", label: "Jurusan", tipe: "teks" },
    { name: "institusi", label: "Asal sekolah atau perguruan tinggi", tipe: "teks" },
    { name: "tahunLulus", label: "Tahun lulus", tipe: "angka" },
  ],
  schema: z.object({
    jenjang: pilihan("Jenjang", JENJANG),
    jurusan: teks("Jurusan"),
    institusi: teks("Asal sekolah atau perguruan tinggi"),
    tahunLulus: tahun("Tahun lulus"),
  }),
  judul: (v) => `${JENJANG[v.jenjang as keyof typeof JENJANG] ?? v.jenjang} ${v.jurusan}`,
};

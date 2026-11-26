import { z } from "zod";
import { teks } from "@/lib/zod";
import { pilihan, tahun, type DefJenis } from "@/modules/validasi/tipe";

const JENJANG = { SMA: "SMA/sederajat", D1: "D-1", D2: "D-2", D3: "D-3", D4: "D-4", S1: "S-1", S2: "S-2", S3: "S-3" };

export const pendidikan: DefJenis = {
  jenis: "PENDIDIKAN",
  slug: "pendidikan",
  label: "Pendidikan",
  buktiWajib: false, // ijazah opsional di MVP (FR-15)
  isian: [
    { name: "jenjang", label: "Jenjang", tipe: "pilih", opsi: JENJANG, opsiPegawai: ["SMA", "D3", "S1", "S2", "S3"] },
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

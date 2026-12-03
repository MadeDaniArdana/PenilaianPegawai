import { z } from "zod";
import { JENJANG } from "@/lib/scoring/jenjang";
import { tanggal, teks } from "@/lib/zod";
import { STATUS } from "@/modules/pegawai/schema";
import { pilihan, tahun } from "@/modules/validasi/tipe";
import { LABEL_JABATAN, LABEL_KOMPETENSI, LABEL_SABUK, LABEL_TIM } from "./skor";

const kunci = <T extends Record<string, string>>(o: T) => Object.keys(o) as [keyof T & string, ...(keyof T & string)[]];

/** Data Satpam = Data Pegawai tanpa NITK dan Keterangan, plus Tim. Jabatan: PJ Wilayah atau Anggota. */
export const satpamSchema = z.object({
  nik: teks("NIK", 30).regex(/^[0-9A-Za-z.\-/]+$/, "NIK hanya boleh berisi huruf, angka, titik, garis, atau garis miring."),
  nama: teks("Nama"),
  jabatan: z.enum(kunci(LABEL_JABATAN), "Jabatan wajib dipilih."),
  tim: z.enum(kunci(LABEL_TIM), "Tim wajib dipilih."),
  /** Kosong = belum ditempatkan di unit kerja; unit harus milik tim yang sama. */
  unitKerjaId: z.union([z.literal("").transform(() => null), z.uuid("Unit kerja tidak valid.")]).default(null),
  mulaiKerja: tanggal("Mulai kerja"),
  email: z.string().trim().min(1, "Email wajib diisi.").toLowerCase().pipe(z.email("Email tidak valid.")),
  telepon: z.union([
    z.string().trim().length(0).transform(() => null),
    z.string().trim().max(20, "No Telp maksimal 20 karakter.").regex(/^\+?[0-9][0-9 \-]*$/, "No Telp hanya boleh berisi angka, spasi, dan tanda hubung."),
  ]),
  status: z.enum(STATUS, "Status wajib dipilih."),
});
export type SatpamInput = z.input<typeof satpamSchema>;
export type SatpamData = z.output<typeof satpamSchema>;

export const pendidikanSatpamSchema = z.object({
  jenjang: pilihan("Jenjang", JENJANG),
  jurusan: teks("Jurusan"),
  institusi: teks("Asal sekolah atau perguruan tinggi"),
  tahunLulus: tahun("Tahun lulus"),
});
export type PendidikanSatpamData = z.output<typeof pendidikanSatpamSchema>;

/** Angka dari isian teks: kosong = belum diukur; koma desimal diterima. */
const angka = (label: string, maks: number, bulat = false) =>
  z.string().transform((v, ctx) => {
    const t = v.trim().replace(",", ".");
    if (!t) return null;
    const n = Number(t);
    if (!Number.isFinite(n) || n < 0 || n > maks || (bulat && !Number.isInteger(n))) {
      ctx.addIssue({ code: "custom", message: `${label} harus ${bulat ? "bilangan bulat" : "angka"} 0 sampai ${maks}.` });
      return z.NEVER;
    }
    return n;
  });

export const BAGIAN_NILAI = ["fisik", "beladiri", "lainnya"] as const;
export type BagianNilai = (typeof BAGIAN_NILAI)[number];

const yaTidak = (label: string) => z.enum(["YA", "TIDAK"], `${label} wajib dipilih.`).transform((v) => v === "YA");

export const nilaiSchema = {
  fisik: z.object({
    lari20m: angka("Lari 20 m", 600),
    wallSit: angka("Wall Sit", 3600),
    illinois: angka("Tes Illinois Agility", 600),
    pushUp: angka("Push Up", 1000, true),
    sitUp: angka("Sit Up", 1000, true),
    bleep: angka("Bleep Test", 1000),
  }),
  beladiri: z.object({
    sabuk: z.union([z.literal("").transform(() => null), z.enum(kunci(LABEL_SABUK), "Sabuk tidak dikenal.")]),
    sertifikatKarate: yaTidak("Sertifikat"),
  }),
  lainnya: z.object({ driver: yaTidak("Driver"), adzan: yaTidak("Azan"), kelistrikan: yaTidak("Kelistrikan") }),
} satisfies Record<BagianNilai, z.ZodType>;

/** Rekam jejak kompetensi: jenis + keterangan. Bukti unggahan opsional, ditangani terpisah. */
export const kompetensiSatpamSchema = z.object({
  jenis: z.enum(kunci(LABEL_KOMPETENSI), "Jenis kompetensi wajib dipilih."),
  keterangan: teks("Keterangan", 300),
});
export type KompetensiSatpamData = z.output<typeof kompetensiSatpamSchema>;

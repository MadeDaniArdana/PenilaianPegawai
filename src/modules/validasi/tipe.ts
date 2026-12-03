// Definisi bersama untuk empat jenis rekam jejak. Dipakai di browser dan server (tanpa akses database).
import { z } from "zod";
import { hariIni } from "@/lib/tanggal";
import type { JenisItem, StatusValidasi } from "@/generated/prisma/enums";

export type IsianRekam = {
  name: string;
  label: string;
  tipe: "teks" | "pilih" | "tanggal" | "angka";
  opsi?: Record<string, string>;
  opsional?: boolean;
  /** Bila diisi, Pegawai hanya boleh memilih opsi ini; Kepegawaian tetap bisa semuanya. */
  opsiPegawai?: string[];
};

export type DefJenis = {
  jenis: JenisItem;
  slug: "pendidikan" | "pelatihan" | "prestasi" | "organisasi";
  label: string;
  isian: IsianRekam[];
  schema: z.ZodType<Record<string, unknown>>;
  buktiWajib: boolean;
  /** Daftar berkas bukti; bila kosong hanya satu "Bukti". Pendidikan: ijazah + transkrip. */
  bukti?: { field: "berkas" | "berkasTranskrip"; label: string }[];
  /** Nama ringkas item, untuk daftar dan antrean. */
  judul: (nilai: Record<string, string>) => string;
};

/** Kolom di tabel untuk tiap berkas bukti. */
const KOLOM_BUKTI = { berkas: "berkasId", berkasTranskrip: "berkasTranskripId" } as const;
export const slotBukti = (def: DefJenis) =>
  (def.bukti ?? [{ field: "berkas" as const, label: "Bukti" }]).map((b) => ({ ...b, kolom: KOLOM_BUKTI[b.field] }));

export const LABEL_STATUS_VALIDASI: Record<StatusValidasi, string> = {
  DRAF: "Draf",
  MENUNGGU: "Menunggu",
  DITERIMA: "Diverifikasi",
  DITOLAK: "Ditolak",
};

export const LABEL_LEVEL = { LOKAL: "Lokal", REGIONAL: "Regional", NASIONAL: "Nasional", INTERNASIONAL: "Internasional" };

export const kunci = <T extends Record<string, string>>(o: T) => Object.keys(o) as [keyof T & string, ...(keyof T & string)[]];

export const pilihan = <T extends Record<string, string>>(label: string, opsi: T) =>
  z.enum(kunci(opsi), `${label} wajib dipilih.`);

export const tahun = (label: string) =>
  z
    .string()
    .trim()
    .regex(/^\d{4}$/, `${label} ditulis 4 angka.`)
    .transform(Number)
    .refine((t) => t >= 1950 && t <= hariIni().getUTCFullYear(), `${label} harus antara 1950 dan tahun ini.`);

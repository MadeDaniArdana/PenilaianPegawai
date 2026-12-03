import { z } from "zod";

const hari = (label: string) =>
  z
    .string()
    .trim()
    .regex(/^\d{1,3}$/, `${label} harus bilangan bulat 0-366.`)
    .transform(Number)
    .refine((n) => n <= 366, `${label} maksimal 366.`);

export const kedisiplinanSchema = z
  .object({
    hariKerja: hari("Hari kerja"),
    hadirTepatWaktu: hari("Hadir tepat waktu"),
    terlambat: hari("Terlambat"),
    tidakHadir: hari("Tidak hadir"),
  })
  .refine((v) => v.hadirTepatWaktu <= v.hariKerja, { path: ["hadirTepatWaktu"], message: "Hadir tepat waktu tidak boleh melebihi hari kerja." });

/** Satu baris respons sistem presensi. */
export const barisPresensiSchema = z.object({
  nik: z.string().min(1),
  hari_kerja: z.coerce.number().int().min(0),
  hadir_tepat_waktu: z.coerce.number().int().min(0),
  terlambat: z.coerce.number().int().min(0).default(0),
  tidak_hadir: z.coerce.number().int().min(0).default(0),
});

import { z } from "zod";

/** Angka 0-100 dengan paling banyak dua desimal; koma diterima. */
export const nilai = (label: string) =>
  z
    .string()
    .trim()
    .regex(/^\d{1,3}([.,]\d{1,2})?$/, `${label} harus angka 0-100 (maksimal 2 desimal).`)
    .transform((v) => Number(v.replace(",", ".")))
    .refine((n) => n <= 100, `${label} maksimal 100.`);

export const kinerjaSchema = z.object({
  ketercapaianProgja: nilai("Ketercapaian Progja"),
  kuesioner: nilai("Kuesioner"),
});

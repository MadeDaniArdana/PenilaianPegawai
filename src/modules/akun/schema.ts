import { z } from "zod";

export const MIN_SANDI = 10;

export const gantiSandiSchema = z
  .object({
    lama: z.string().min(1, "Kata sandi saat ini wajib diisi."),
    baru: z.string().min(MIN_SANDI, `Kata sandi baru minimal ${MIN_SANDI} karakter.`).max(128, "Kata sandi terlalu panjang."),
    ulang: z.string(),
  })
  .refine((v) => v.baru === v.ulang, { path: ["ulang"], message: "Ulangi kata sandi baru dengan sama." })
  .refine((v) => v.baru !== v.lama, { path: ["baru"], message: "Kata sandi baru harus berbeda dari yang lama." });

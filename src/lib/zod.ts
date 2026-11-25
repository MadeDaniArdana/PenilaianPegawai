import { z } from "zod";
import { parseTanggal } from "@/lib/tanggal";

export const teks = (label: string, maks = 150) =>
  z.string().trim().min(1, `${label} wajib diisi.`).max(maks, `${label} maksimal ${maks} karakter.`);

export const tanggal = (label: string) =>
  z.string().transform((v, ctx) => {
    const d = parseTanggal(v);
    if (d) return d;
    ctx.addIssue({ code: "custom", message: `${label} harus tanggal berformat dd/mm/yyyy.` });
    return z.NEVER;
  });

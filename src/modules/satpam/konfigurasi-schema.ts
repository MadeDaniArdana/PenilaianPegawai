import { z } from "zod";
import { JENJANG } from "@/lib/scoring/jenjang";
import { nilai } from "@/modules/kinerja/schema";
import { LABEL_SABUK } from "./skor";

const desimal = (label: string) =>
  z
    .string()
    .trim()
    .regex(/^\d{1,3}([.,]\d{1,2})?$/, `${label} harus angka.`)
    .transform((v) => Number(v.replace(",", ".")))
    .refine((n) => n <= 100, `${label} maksimal 100.`);

export const ISIAN_BOBOT_SATPAM = {
  bobotPendidikan: "Bobot Pendidikan (%)",
  bobotKinerja: "Bobot Kinerja (%)",
  bobotKedisiplinan: "Bobot Kedisiplinan (%)",
  bobotTesFisik: "Tes Fisik (%)",
  bobotBelaDiri: "Bela Diri (%)",
  bobotDriver: "Driver (%)",
  bobotAzan: "Azan (%)",
  bobotKelistrikan: "Kelistrikan (%)",
} as const;

const sen = (...xs: number[]) => xs.reduce((a, b) => a + Math.round(b * 100), 0);

/** Bobot kompetensi = jumlah lima komponen kompetensi; seluruh bobot utama harus berjumlah 100. */
export const konfigSatpamSchema = z
  .object(Object.fromEntries(Object.entries(ISIAN_BOBOT_SATPAM).map(([k, label]) => [k, desimal(label)])) as Record<keyof typeof ISIAN_BOBOT_SATPAM, ReturnType<typeof desimal>>)
  .refine((v) => sen(v.bobotPendidikan, v.bobotKinerja, v.bobotKedisiplinan, v.bobotTesFisik, v.bobotBelaDiri, v.bobotDriver, v.bobotAzan, v.bobotKelistrikan) === 10000, {
    path: ["bobotKelistrikan"],
    message: "Pendidikan + Kompetensi (jumlah lima komponen) + Kinerja + Kedisiplinan harus 100.",
  });

export const KELOMPOK_SKOR_SATPAM = {
  PENDIDIKAN: { label: "Jenjang pendidikan", kunci: Object.keys(JENJANG) },
  BELA_DIRI: { label: "Bela diri karate (sabuk)", kunci: ["HITAM", "COKLAT", "BIRU", "HIJAU", "KUNING", "PUTIH"] },
} as const;
export type KelompokSatpam = keyof typeof KELOMPOK_SKOR_SATPAM;
export const LABEL_KUNCI_SATPAM: Record<string, string> = { ...JENJANG, ...LABEL_SABUK };

export const skorSatpamSchema = z
  .array(
    z
      .object({
        kelompok: z.enum(["PENDIDIKAN", "BELA_DIRI"]),
        kunci: z.string(),
        skor: z.union([z.string().trim().length(0).transform(() => null), nilai("Skor")]),
      })
      .refine((s) => (KELOMPOK_SKOR_SATPAM[s.kelompok].kunci as readonly string[]).includes(s.kunci), "Kunci skor tidak dikenal."),
  )
  .max(50);

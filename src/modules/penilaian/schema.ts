import { z } from "zod";
import { JENJANG } from "@/lib/scoring/jenjang";
import { nilai } from "@/modules/kinerja/schema";

const desimal = (label: string, maks: number) =>
  z
    .string()
    .trim()
    .regex(/^\d{1,5}([.,]\d{1,2})?$/, `${label} harus angka.`)
    .transform((v) => Number(v.replace(",", ".")))
    .refine((n) => n <= maks, `${label} maksimal ${maks}.`);

export const ISIAN_KONFIGURASI = {
  bobotPendidikan: "Bobot Pendidikan (%)",
  bobotKompetensi: "Bobot Kompetensi (%)",
  bobotKinerja: "Bobot Kinerja (%)",
  bobotKedisiplinan: "Bobot Kedisiplinan (%)",
  bobotPelatihan: "Bobot Pelatihan (%)",
  bobotSertifikasi: "Bobot Sertifikasi (%)",
  bobotPrestasi: "Bobot Prestasi (%)",
  bobotOrganisasi: "Bobot Organisasi (%)",
} as const;

type Kunci = keyof typeof ISIAN_KONFIGURASI;
const bobot = (k: Kunci) => desimal(ISIAN_KONFIGURASI[k], 100);

export const konfigurasiSchema = z
  .object({
    bobotPendidikan: bobot("bobotPendidikan"),
    bobotKompetensi: bobot("bobotKompetensi").refine((n) => n > 0, "Bobot Kompetensi harus lebih dari 0."),
    bobotKinerja: bobot("bobotKinerja"),
    bobotKedisiplinan: bobot("bobotKedisiplinan"),
    bobotPelatihan: bobot("bobotPelatihan"),
    bobotSertifikasi: bobot("bobotSertifikasi"),
    bobotPrestasi: bobot("bobotPrestasi"),
    bobotOrganisasi: bobot("bobotOrganisasi"),
  })
  // Dibandingkan dalam sen agar 0,1 + 0,2 tidak dianggap beda.
  .refine((v) => sen(v.bobotPendidikan, v.bobotKompetensi, v.bobotKinerja, v.bobotKedisiplinan) === 10000, {
    path: ["bobotKinerja"],
    message: "Bobot Pendidikan + Kompetensi + Kinerja + Kedisiplinan harus 100.",
  })
  .refine(
    (v) => sen(v.bobotPelatihan, v.bobotSertifikasi, v.bobotPrestasi, v.bobotOrganisasi) === sen(v.bobotKompetensi),
    { path: ["bobotOrganisasi"], message: "Empat bobot kompetensi harus berjumlah sama dengan Bobot Kompetensi." },
  );

function sen(...xs: number[]) {
  return xs.reduce((a, b) => a + Math.round(b * 100), 0);
}

export const KELOMPOK_SKOR = {
  PENDIDIKAN: { label: "Jenjang pendidikan", kunci: Object.keys(JENJANG) },
  LEVEL_PELATIHAN: { label: "Level pelatihan", kunci: ["INTERNASIONAL", "NASIONAL", "REGIONAL", "LOKAL"] },
  LEVEL_SERTIFIKASI: { label: "Level sertifikasi", kunci: ["INTERNASIONAL", "NASIONAL", "REGIONAL", "LOKAL"] },
  PRESTASI: {
    label: "Prestasi (level dan hasil)",
    kunci: ["INTERNASIONAL", "NASIONAL", "REGIONAL", "LOKAL"].flatMap((l) => [`${l}:JUARA`, `${l}:PESERTA`]),
  },
  ORGANISASI: { label: "Peran organisasi", kunci: ["KETUA", "WAKIL", "SEKRETARIS", "BENDAHARA", "KOORDINATOR", "ANGGOTA"] },
} as const;

export type Kelompok = keyof typeof KELOMPOK_SKOR;

/** Kosong = jenis itu tidak diberi skor (tidak dihitung). */
export const skorSchema = z
  .array(
    z
      .object({
        kelompok: z.enum(Object.keys(KELOMPOK_SKOR) as [Kelompok, ...Kelompok[]]),
        kunci: z.string(),
        skor: z.union([z.string().trim().length(0).transform(() => null), nilai("Skor")]),
      })
      .refine((s) => (KELOMPOK_SKOR[s.kelompok].kunci as readonly string[]).includes(s.kunci), "Kunci skor tidak dikenal."),
  )
  .max(100);

import type { Tx } from "@/lib/db";
import { JENJANG } from "@/lib/scoring/jenjang";
import { LABEL_SABUK, SKOR_SABUK } from "./skor";

export type KonfigSatpam = {
  bobot: { pendidikan: number; kompetensi: number; kinerja: number; kedisiplinan: number; tesFisik: number; belaDiri: number; driver: number; azan: number; kelistrikan: number };
  skor: { pendidikan: Record<string, number>; belaDiri: Record<string, number> };
  ambang: { cukup: number; baik: number; sangatBaik: number };
};

/** Skor pendidikan bawaan bila belum dikonfigurasi (sama dengan bawaan tendik). */
const PENDIDIKAN_BAWAAN: Record<keyof typeof JENJANG, number> = { S3: 100, S2: 90, S1: 80, D3: 70, SMA: 60 };

/** Konfigurasi aktif satpam; tanpa data memakai nilai bawaan agar perhitungan tetap jalan. */
export async function muatKonfigSatpam(tx: Tx): Promise<KonfigSatpam> {
  const [k, skor, tendik] = await Promise.all([
    tx.konfigurasiSatpam.findFirst({ where: { aktif: true } }),
    tx.skorSatpam.findMany(),
    tx.konfigurasiPenilaian.findFirst({ where: { aktif: true } }),
  ]);
  const kelompok = (nama: string) => Object.fromEntries(skor.filter((s) => s.kelompok === nama).map((s) => [s.kunci, s.skor.toNumber()]));
  const n = (v: { toNumber(): number } | undefined, bawaan: number) => (v ? v.toNumber() : bawaan);
  return {
    bobot: {
      pendidikan: n(k?.bobotPendidikan, 15), kompetensi: n(k?.bobotKompetensi, 25), kinerja: n(k?.bobotKinerja, 40), kedisiplinan: n(k?.bobotKedisiplinan, 20),
      tesFisik: n(k?.bobotTesFisik, 10), belaDiri: n(k?.bobotBelaDiri, 10), driver: n(k?.bobotDriver, 2), azan: n(k?.bobotAzan, 2), kelistrikan: n(k?.bobotKelistrikan, 1),
    },
    skor: {
      pendidikan: skor.some((s) => s.kelompok === "PENDIDIKAN") ? kelompok("PENDIDIKAN") : PENDIDIKAN_BAWAAN,
      belaDiri: skor.some((s) => s.kelompok === "BELA_DIRI") ? kelompok("BELA_DIRI") : SKOR_SABUK,
    },
    ambang: { cukup: tendik?.ambangCukup ?? 45, baik: tendik?.ambangBaik ?? 65, sangatBaik: tendik?.ambangSangatBaik ?? 85 },
  };
}

export { LABEL_SABUK };

import { db } from "@/lib/db";
import { requireRole } from "@/lib/rbac";
import { muatKonfigurasi } from "@/modules/penilaian/hitung";
import { ISIAN_KONFIGURASI, KELOMPOK_SKOR, type Kelompok } from "@/modules/penilaian/schema";
import { FormKonfigurasi } from "./formulir";

export default async function KonfigurasiPenilaian() {
  await requireRole("KEPEGAWAIAN");
  const [aktif, skor, cfg] = await Promise.all([
    db.konfigurasiPenilaian.findFirstOrThrow({ where: { aktif: true } }),
    db.skorReferensi.findMany(),
    muatKonfigurasi(db),
  ]);
  const teks = (n: { toNumber(): number }) => String(n.toNumber()).replace(".", ",");
  const bobot = Object.fromEntries(
    (Object.keys(ISIAN_KONFIGURASI) as (keyof typeof ISIAN_KONFIGURASI)[]).map((k) => [k, teks(aktif[k])]),
  );
  const daftarSkor = (Object.keys(KELOMPOK_SKOR) as Kelompok[]).flatMap((kelompok) =>
    KELOMPOK_SKOR[kelompok].kunci.map((kunci) => {
      const s = skor.find((x) => x.kelompok === kelompok && x.kunci === kunci);
      return { kelompok, kunci, skor: s ? teks(s.skor) : "" };
    }),
  );

  return <FormKonfigurasi key={aktif.id} bobot={bobot} skor={daftarSkor} ambang={cfg.ambang} />;
}

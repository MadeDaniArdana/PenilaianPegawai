import { requireRole } from "@/lib/rbac";
import { db } from "@/lib/db";
import { KELOMPOK_SKOR_SATPAM, type KelompokSatpam } from "@/modules/satpam/konfigurasi-schema";
import { muatKonfigSatpam } from "@/modules/satpam/konfigurasi";
import { FormKonfigSatpam } from "./formulir";

export default async function KonfigurasiSatpam() {
  await requireRole("KEPEGAWAIAN");
  const [cfg, tersimpan] = await Promise.all([muatKonfigSatpam(db), db.konfigurasiSatpam.findFirst({ where: { aktif: true } })]);
  const teks = (n: number) => String(n).replace(".", ",");
  const b = cfg.bobot;
  const bobot = {
    bobotPendidikan: teks(b.pendidikan), bobotKinerja: teks(b.kinerja), bobotKedisiplinan: teks(b.kedisiplinan),
    bobotTesFisik: teks(b.tesFisik), bobotBelaDiri: teks(b.belaDiri), bobotDriver: teks(b.driver), bobotAzan: teks(b.azan), bobotKelistrikan: teks(b.kelistrikan),
  };
  const skor = (Object.keys(KELOMPOK_SKOR_SATPAM) as KelompokSatpam[]).flatMap((kelompok) =>
    KELOMPOK_SKOR_SATPAM[kelompok].kunci.map((kunci) => {
      const nilai = (kelompok === "PENDIDIKAN" ? cfg.skor.pendidikan : cfg.skor.belaDiri)[kunci];
      return { kelompok, kunci, skor: nilai === undefined ? "" : teks(nilai) };
    }),
  );
  return <FormKonfigSatpam key={tersimpan?.id ?? "bawaan"} bobot={bobot} skor={skor} ambang={cfg.ambang} />;
}

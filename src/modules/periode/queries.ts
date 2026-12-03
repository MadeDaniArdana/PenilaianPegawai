import { cache } from "react";
import { db } from "@/lib/db";
import { LABEL_SEMESTER } from "./schema";

export const daftarPeriode = () => db.periode.findMany({ orderBy: [{ mulai: "desc" }] });

/** Dipakai header (layout) dan Beranda dalam render yang sama: `cache` membuatnya dihitung sekali. */
export const labelPeriodeAktif = cache(async () => {
  const p = await db.periode.findFirst({ where: { aktif: true } });
  return p ? `${p.tahunAkademik} ${LABEL_SEMESTER[p.semester]}` : "Belum ada periode aktif";
});

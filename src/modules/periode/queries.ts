import { db } from "@/lib/db";
import { LABEL_SEMESTER } from "./schema";

export const daftarPeriode = () => db.periode.findMany({ orderBy: [{ mulai: "desc" }] });

export async function labelPeriodeAktif() {
  const p = await db.periode.findFirst({ where: { aktif: true } });
  return p ? `${p.tahunAkademik} ${LABEL_SEMESTER[p.semester]}` : "Belum ada periode aktif";
}

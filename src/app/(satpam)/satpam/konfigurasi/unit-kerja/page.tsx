import { db } from "@/lib/db";
import { requireRole } from "@/lib/rbac";
import { TabelUnitSatpam } from "./tabel";

export default async function UnitKerjaSatpam() {
  await requireRole("KEPEGAWAIAN");
  const rows = await db.unitKerjaSatpam.findMany({ include: { _count: { select: { satpam: true } } }, orderBy: [{ tim: "asc" }, { nama: "asc" }] });
  return <TabelUnitSatpam rows={rows.map((u) => ({ id: u.id, nama: u.nama, tim: u.tim, satpam: u._count.satpam }))} />;
}

import { requireRole } from "@/lib/rbac";
import { daftarUnit } from "@/modules/unit-kerja/service";
import { TabelUnit } from "./tabel";

export default async function UnitKerja() {
  await requireRole("KEPEGAWAIAN");
  return <TabelUnit rows={await daftarUnit()} />;
}

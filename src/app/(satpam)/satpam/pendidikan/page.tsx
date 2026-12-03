import { requireRole } from "@/lib/rbac";
import { pendidikanSatpam, satpamAktif } from "@/modules/satpam/queries";
import { TabelPendidikan } from "./tabel";

export default async function PendidikanSatpam() {
  await requireRole("KEPEGAWAIAN");
  const [rows, satpam] = await Promise.all([pendidikanSatpam(), satpamAktif()]);
  return <TabelPendidikan rows={rows} satpam={satpam.map((s) => ({ value: s.id, label: `${s.nama} (${s.nik})` }))} />;
}

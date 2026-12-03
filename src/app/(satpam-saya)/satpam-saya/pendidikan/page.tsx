import { requireSatpam } from "@/lib/rbac";
import { pendidikanSaya } from "@/modules/satpam/queries";
import { TabelPendidikanSaya } from "../tabel";

export default async function PendidikanSaya() {
  const sesi = await requireSatpam();
  return <TabelPendidikanSaya rows={await pendidikanSaya(sesi.satpamId)} />;
}

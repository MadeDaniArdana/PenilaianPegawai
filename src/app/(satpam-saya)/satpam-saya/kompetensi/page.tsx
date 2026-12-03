import { requireSatpam } from "@/lib/rbac";
import { kompetensiSaya } from "@/modules/satpam/queries";
import { TabelKompetensiSaya } from "../tabel";

export default async function KompetensiSaya() {
  const sesi = await requireSatpam();
  return <TabelKompetensiSaya rows={await kompetensiSaya(sesi.satpamId)} />;
}

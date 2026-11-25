import { requireRole } from "@/lib/rbac";
import { formatTanggal } from "@/lib/tanggal";
import { daftarPeriode } from "@/modules/periode/queries";
import { TabelPeriode } from "./tabel";

export default async function Periode() {
  await requireRole("KEPEGAWAIAN");
  const rows = (await daftarPeriode()).map((p) => ({
    id: p.id,
    tahunAkademik: p.tahunAkademik,
    semester: p.semester,
    mulai: formatTanggal(p.mulai),
    selesai: formatTanggal(p.selesai),
    aktif: p.aktif,
    ditutup: p.ditutup,
  }));
  return <TabelPeriode rows={rows} />;
}

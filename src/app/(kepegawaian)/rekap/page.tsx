import { HalamanRekap } from "@/components/halaman-rekap";
import { requireRole } from "@/lib/rbac";
import { daftarPeriode } from "@/modules/periode/queries";

/** Tanpa pilihan di URL, periode aktif dipakai; `periode=` kosong = Semua periode. */
export default async function RekapNilai({ searchParams }: { searchParams: Promise<{ periode?: string; unit?: string }> }) {
  await requireRole("KEPEGAWAIAN");
  const params = await searchParams;
  const aktif = (await daftarPeriode()).find((p) => p.aktif);
  const pilihan = params.periode === undefined && aktif ? { ...params, periode: aktif.id } : params;
  return <HalamanRekap judul="Rekap Nilai" action="/rekap" jenis="rekap" params={pilihan} />;
}

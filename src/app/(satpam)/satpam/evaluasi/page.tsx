import { TombolEkspor } from "@/components/tombol-ekspor";
import { PilihPeriode } from "@/components/pilih-periode";
import { TabelNilaiSatpam } from "@/components/tabel-nilai-satpam";
import { requireRole } from "@/lib/rbac";
import { pilihPeriode } from "@/modules/penilaian/queries";
import { nilaiSatpamPeriode } from "@/modules/satpam/queries";

/** Evaluasi satpam: peringkat berdasarkan total nilai beserta predikat. 10 teratas dan terbawah ada di Beranda. */
export default async function EvaluasiSatpam({ searchParams }: { searchParams: Promise<{ periode?: string }> }) {
  await requireRole("KEPEGAWAIAN");
  const { periode, pilihan } = await pilihPeriode((await searchParams).periode);
  if (!periode) return <p>Belum ada periode. Buat di menu Periode pada Dashboard Pegawai.</p>;
  const urutan = (await nilaiSatpamPeriode(periode.id))
    .filter((r) => r.adaKinerja)
    .sort((a, b) => b.total - a.total || a.nama.localeCompare(b.nama, "id"));

  return (
    <>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <h1 className="mr-auto text-2xl font-semibold tracking-tight">Evaluasi Satpam</h1>
        <TombolEkspor jenis="satpam-penilaian" query={`periode=${periode.id}`} />
      </div>
      <PilihPeriode action="/satpam/evaluasi" pilihan={pilihan} nilai={periode.id} />
      <p className="mb-3 text-muted-foreground">{urutan.length} satpam diperingkat berdasarkan total nilai.</p>
      <TabelNilaiSatpam rows={urutan} peringkat />
    </>
  );
}

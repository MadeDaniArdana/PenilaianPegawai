import { TombolEkspor } from "@/components/tombol-ekspor";
import { PilihPeriode } from "@/components/pilih-periode";
import { TabelNilaiSatpam } from "@/components/tabel-nilai-satpam";
import { requireRole } from "@/lib/rbac";
import { pilihPeriode } from "@/modules/penilaian/queries";
import { nilaiSatpamPeriode } from "@/modules/satpam/queries";

/** Rekap nilai satpam per tim, seperti Rekap Nilai tendik: hanya satpam yang sudah punya nilai kinerja pada periode itu. */
export default async function RekapSatpam({ searchParams }: { searchParams: Promise<{ periode?: string }> }) {
  await requireRole("KEPEGAWAIAN");
  const { periode, pilihan } = await pilihPeriode((await searchParams).periode);
  if (!periode) return <p>Belum ada periode. Buat di menu Periode pada Dashboard Pegawai.</p>;
  const rows = (await nilaiSatpamPeriode(periode.id))
    .filter((r) => r.adaKinerja)
    .sort((a, b) => a.tim.localeCompare(b.tim) || a.jabatan.localeCompare(b.jabatan) || a.nama.localeCompare(b.nama, "id"));

  return (
    <>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <h1 className="mr-auto text-2xl font-semibold tracking-tight">Rekap Nilai Satpam</h1>
        <TombolEkspor jenis="satpam-rekap" query={`periode=${periode.id}`} />
      </div>
      <PilihPeriode action="/satpam/rekap" pilihan={pilihan} nilai={periode.id} />
      <p className="mb-2 text-muted-foreground">
        {rows.length} baris. Total = Pendidikan + Kompetensi (rata-rata berbobot Tes Fisik, Bela Diri, Driver, Azan, Kelistrikan) + Kinerja + Kedisiplinan, berbobot.
      </p>
      <TabelNilaiSatpam rows={rows} />
    </>
  );
}

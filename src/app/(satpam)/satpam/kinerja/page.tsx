import { TombolEkspor } from "@/components/tombol-ekspor";
import { PilihPeriode } from "@/components/pilih-periode";
import { requireRole } from "@/lib/rbac";
import { pilihPeriode } from "@/modules/penilaian/queries";
import { daftarKinerjaSatpam } from "@/modules/satpam/nilai-tambahan";
import { simpanKinerjaSatpamAction } from "@/modules/satpam/nilai-tambahan-actions";
import { TabelKinerja } from "@/app/(kepegawaian)/kinerja/tabel";

export default async function KinerjaSatpam({ searchParams }: { searchParams: Promise<{ periode?: string }> }) {
  await requireRole("KEPEGAWAIAN");
  const { periode, pilihan } = await pilihPeriode((await searchParams).periode);
  return (
    <>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <h1 className="mr-auto text-2xl font-semibold tracking-tight">Kinerja Satpam</h1>
        <TombolEkspor jenis="satpam-kinerja" query={`periode=${periode?.id ?? ""}`} />
      </div>
      {!periode ? (
        <p>Belum ada periode. Buat di menu Periode pada Dashboard Pegawai.</p>
      ) : (
        <>
          <PilihPeriode action="/satpam/kinerja" pilihan={pilihan} nilai={periode.id} />
          <p className="mb-2 text-muted-foreground">
            {periode.ditutup ? "Periode sudah ditutup; nilai tidak dapat diubah." : "Isi nilai 0-100 lalu simpan per baris. Nilai kinerja = rata-rata keduanya."}
          </p>
          <TabelKinerja key={periode.id} periodeId={periode.id} terkunci={periode.ditutup} rows={await daftarKinerjaSatpam(periode.id)} simpan={simpanKinerjaSatpamAction} />
        </>
      )}
    </>
  );
}

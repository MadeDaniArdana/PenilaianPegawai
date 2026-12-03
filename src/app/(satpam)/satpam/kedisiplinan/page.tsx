import { TombolEkspor } from "@/components/tombol-ekspor";
import { PilihPeriode } from "@/components/pilih-periode";
import { requireRole } from "@/lib/rbac";
import { presensiAktif } from "@/modules/kedisiplinan/presensi";
import { pilihPeriode } from "@/modules/penilaian/queries";
import { daftarKedisiplinanSatpam } from "@/modules/satpam/nilai-tambahan";
import { simpanKedisiplinanSatpamAction, sinkronPresensiSatpamAction } from "@/modules/satpam/nilai-tambahan-actions";
import { TabelKedisiplinan } from "@/app/(kepegawaian)/kedisiplinan/tabel";

export default async function KedisiplinanSatpam({ searchParams }: { searchParams: Promise<{ periode?: string }> }) {
  await requireRole("KEPEGAWAIAN");
  const { periode, pilihan } = await pilihPeriode((await searchParams).periode);
  return (
    <>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <h1 className="mr-auto text-2xl font-semibold tracking-tight">Kedisiplinan Satpam</h1>
        <TombolEkspor jenis="satpam-kedisiplinan" query={`periode=${periode?.id ?? ""}`} />
      </div>
      {!periode ? (
        <p>Belum ada periode. Buat di menu Periode pada Dashboard Pegawai.</p>
      ) : (
        <>
          <PilihPeriode action="/satpam/kedisiplinan" pilihan={pilihan} nilai={periode.id} />
          <p className="mb-2 text-muted-foreground">
            {periode.ditutup
              ? "Periode sudah ditutup; nilai tidak dapat diubah."
              : "Nilai Kedisiplinan = hari hadir tepat waktu ÷ hari kerja × 100. Data diambil dari sistem presensi (dicocokkan lewat NIK) atau diisi manual. Satpam tanpa data dinilai 0."}
          </p>
          <TabelKedisiplinan
            key={periode.id}
            periodeId={periode.id}
            terkunci={periode.ditutup}
            presensiAktif={presensiAktif()}
            rows={await daftarKedisiplinanSatpam(periode.id)}
            simpan={simpanKedisiplinanSatpamAction}
            sinkronAksi={sinkronPresensiSatpamAction}
          />
        </>
      )}
    </>
  );
}

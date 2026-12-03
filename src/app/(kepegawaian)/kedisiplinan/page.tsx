import { PilihPeriode } from "@/components/pilih-periode";
import { requireRole } from "@/lib/rbac";
import { daftarKedisiplinan } from "@/modules/kedisiplinan/queries";
import { presensiAktif } from "@/modules/kedisiplinan/presensi";
import { pilihPeriode } from "@/modules/penilaian/queries";
import { TabelKedisiplinan } from "./tabel";

export default async function Kedisiplinan({ searchParams }: { searchParams: Promise<{ periode?: string }> }) {
  await requireRole("KEPEGAWAIAN");
  const { periode, pilihan } = await pilihPeriode((await searchParams).periode);
  return (
    <>
      <h1 className="mb-3 text-2xl font-semibold tracking-tight">Kedisiplinan</h1>
      {!periode ? (
        <p>Belum ada periode. Buat di menu Periode.</p>
      ) : (
        <>
          <PilihPeriode action="/kedisiplinan" pilihan={pilihan} nilai={periode.id} />
          <p className="mb-2 text-muted-foreground">
            {periode.ditutup
              ? "Periode sudah ditutup; nilai tidak dapat diubah."
              : "Nilai Kedisiplinan = hari hadir tepat waktu ÷ hari kerja × 100. Data diambil otomatis dari sistem presensi, atau bisa diisi manual per pegawai. Pegawai tanpa data dinilai 0."}
          </p>
          <TabelKedisiplinan
            key={periode.id}
            periodeId={periode.id}
            terkunci={periode.ditutup}
            presensiAktif={presensiAktif()}
            rows={await daftarKedisiplinan(periode)}
          />
        </>
      )}
    </>
  );
}

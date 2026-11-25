import { PilihPeriode } from "@/components/pilih-periode";
import { requireRole } from "@/lib/rbac";
import { daftarKinerja, pilihPeriode } from "@/modules/penilaian/queries";
import { TabelKinerja } from "./tabel";

export default async function Kinerja({ searchParams }: { searchParams: Promise<{ periode?: string }> }) {
  await requireRole("KEPEGAWAIAN");
  const { periode, pilihan } = await pilihPeriode((await searchParams).periode);
  return (
    <>
      <h1 className="mb-3 text-2xl font-semibold tracking-tight">Kinerja</h1>
      {!periode ? (
        <p>Belum ada periode. Buat di menu Periode.</p>
      ) : (
        <>
          <PilihPeriode action="/kinerja" pilihan={pilihan} nilai={periode.id} />
          <p className="mb-2 text-muted-foreground">
            {periode.ditutup
              ? "Periode sudah ditutup; nilai tidak dapat diubah."
              : "Isi nilai 0-100 lalu simpan per baris. Nilai kinerja = rata-rata keduanya."}
          </p>
          <TabelKinerja key={periode.id} periodeId={periode.id} terkunci={periode.ditutup} rows={await daftarKinerja(periode.id)} />
        </>
      )}
    </>
  );
}

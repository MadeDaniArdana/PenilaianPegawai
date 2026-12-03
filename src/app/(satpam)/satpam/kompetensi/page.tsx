import { TombolEkspor } from "@/components/tombol-ekspor";
import Link from "next/link";
import { PilihPeriode } from "@/components/pilih-periode";
import { requireRole } from "@/lib/rbac";
import { pilihPeriode } from "@/modules/penilaian/queries";
import { nilaiSatpamPeriode } from "@/modules/satpam/queries";
import { TabelKompetensi } from "./tabel";

export default async function NilaiKompetensiSatpam({ searchParams }: { searchParams: Promise<{ periode?: string }> }) {
  await requireRole("KEPEGAWAIAN");
  const { periode, pilihan } = await pilihPeriode((await searchParams).periode);
  if (!periode) return <p>Belum ada periode. Buat di menu Periode pada Dashboard Pegawai.</p>;
  const rows = await nilaiSatpamPeriode(periode.id);

  return (
    <>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <h1 className="mr-auto text-2xl font-semibold tracking-tight">Nilai Kompetensi Satpam</h1>
        <TombolEkspor jenis="satpam-kompetensi" query={`periode=${periode.id}`} />
      </div>
      <PilihPeriode action="/satpam/kompetensi" pilihan={pilihan} nilai={periode.id} />
      <p className="mb-3 text-muted-foreground">
        Tes Fisik diinput di menu <Link href={`/satpam/tes-fisik?periode=${periode.id}`} className="text-primary underline">Tes Fisik</Link>; hasilnya (skor 0 sampai 100) tampil di sini.
        Driver, Azan, dan Kelistrikan cukup diceklis: tercentang bernilai 100. Total nilai = rata-rata lima komponen.
      </p>
      <TabelKompetensi periodeId={periode.id} rows={rows} />
    </>
  );
}

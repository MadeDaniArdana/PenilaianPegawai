import { PilihPeriode } from "@/components/pilih-periode";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { requireRole } from "@/lib/rbac";
import { pilihPeriode } from "@/modules/penilaian/queries";
import { nilaiSatpamPeriode } from "@/modules/satpam/queries";
import { KUNCI_FISIK, TES_FISIK } from "@/modules/satpam/skor";
import { TabelTesFisik } from "./tabel";

const KATEGORI = ["Sangat Baik", "Baik", "Cukup", "Kurang", "Kurang Sekali"];

export default async function TesFisikSatpam({ searchParams }: { searchParams: Promise<{ periode?: string }> }) {
  await requireRole("KEPEGAWAIAN");
  const { periode, pilihan } = await pilihPeriode((await searchParams).periode);
  if (!periode) return <p>Belum ada periode. Buat di menu Periode pada Dashboard Pegawai.</p>;
  const rows = await nilaiSatpamPeriode(periode.id);

  return (
    <>
      <h1 className="mb-3 text-2xl font-semibold tracking-tight">Tes Fisik Satpam</h1>
      <PilihPeriode action="/satpam/tes-fisik" pilihan={pilihan} nilai={periode.id} />
      <p className="mb-3 text-muted-foreground">
        Input hasil enam tes per satpam untuk periode yang dipilih. Tiap tes dinilai 1 sampai 5 menurut norma di bawah.
        Skor = (jumlah poin ÷ 3) × 10, dan hasilnya menjadi nilai Tes Fisik di menu Nilai Kompetensi.
      </p>
      <TabelTesFisik periodeId={periode.id} rows={rows} />

      <h2 className="mt-6 mb-2 font-semibold">Norma penilaian tes (putra)</h2>
      <div className="kartu overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Kategori</TableHead>
              <TableHead>Poin</TableHead>
              {KUNCI_FISIK.map((k) => (
                <TableHead key={k}>
                  {TES_FISIK[k].label}
                  <span className="block text-[0.65rem] font-normal normal-case opacity-80">{TES_FISIK[k].satuan}</span>
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {KATEGORI.map((kategori, i) => (
              <TableRow key={kategori}>
                <TableCell className="font-medium">{kategori}</TableCell>
                <TableCell>{5 - i}</TableCell>
                {KUNCI_FISIK.map((k) => (
                  <TableCell key={k}>{TES_FISIK[k].pita[i].rentang}</TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      <p className="mt-2 text-xs text-muted-foreground">
        Kategori skor akhir: Sangat Baik &gt; 85, Baik 70 sampai 85, Cukup 60 sampai 69, Kurang 50 sampai 59, Kurang Sekali &lt; 50. Tes yang belum diinput dihitung 0 poin.
        Penilaian Bleep Test disesuaikan dengan rata-rata umur peserta (30 sampai 44 tahun).
      </p>
    </>
  );
}

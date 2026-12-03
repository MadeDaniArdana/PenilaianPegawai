import { TombolEkspor } from "@/components/tombol-ekspor";
import Link from "next/link";
import { selectClass } from "@/components/field";
import { PilihPeriode } from "@/components/pilih-periode";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { requireRole } from "@/lib/rbac";
import { angka } from "@/modules/penilaian/label";
import { matriksKompetensiPeriode, nilaiPeriode, pilihPeriode } from "@/modules/penilaian/queries";
import { daftarUnit } from "@/modules/unit-kerja/service";

export default async function NilaiKompetensi({
  searchParams,
}: {
  searchParams: Promise<{ periode?: string; unit?: string }>;
}) {
  await requireRole("KEPEGAWAIAN");
  const params = await searchParams;
  const { periode, pilihan } = await pilihPeriode(params.periode);
  if (!periode) return <p>Belum ada periode. Buat di menu Periode.</p>;
  const unit = await daftarUnit();
  const unitDipilih = unit.find((u) => u.id === params.unit);
  const pegawai = (await nilaiPeriode(periode)).filter((r) => !unitDipilih || r.unitKerjaId === unitDipilih.id);
  const { matriks } = await matriksKompetensiPeriode(periode, pegawai);
  const rows = pegawai.map((r, i) => ({
    ...r,
    subtotal: matriks.kelompok.map((k) => k.total[i]),
    totalKompetensi: matriks.akhir[i],
    nilaiAkhir: matriks.akhirPersen[i],
  }))
    .sort((a, b) => b.nilaiAkhir - a.nilaiAkhir || a.nama.localeCompare(b.nama, "id"));

  return (
    <>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <h1 className="mr-auto text-2xl font-semibold tracking-tight">Nilai Kompetensi</h1>
        <TombolEkspor jenis="kompetensi" query={`periode=${periode.id}&unit=${unitDipilih?.id ?? ""}`} />
      </div>
      <PilihPeriode action="/kompetensi" pilihan={pilihan} nilai={periode.id}>
        <select name="unit" aria-label="Unit Kerja" defaultValue={unitDipilih?.id ?? ""} className={`${selectClass} max-w-64`}>
          <option value="">Semua Unit Kerja</option>
          {unit.map((u) => (
            <option key={u.id} value={u.id}>
              {u.nama}
            </option>
          ))}
        </select>
      </PilihPeriode>
      <p className="mb-2 text-muted-foreground">
        Nilai Tenaga Kependidikan menjumlahkan empat subtotal berbobot dari data berstatus Diverifikasi. Klik nama untuk melihat rinciannya.
      </p>
      <div className="kartu overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow>
              {["No", "Nama", "Jabatan", "Pelatihan", "Sertifikasi", "Prestasi", "Organisasi", "Nilai Tenaga Kependidikan", `Total Nilai (${matriks.persenAkhir}%)`].map((h) => (
                <TableHead key={h}>{h}</TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((r, i) => (
              <TableRow key={r.pegawaiId} className="h-11">
                <TableCell>{i + 1}</TableCell>
                <TableCell className="font-medium">
                  <Link className="text-primary underline-offset-4 hover:underline" href={`/kompetensi/${r.pegawaiId}?periode=${periode.id}`}>
                    {r.nama}
                  </Link>
                </TableCell>
                <TableCell className="min-w-40 whitespace-normal">{r.jabatan}</TableCell>
                {r.subtotal.map((n, j) => (
                  <TableCell key={j} className="tabular-nums">
                    {angka(n)}
                  </TableCell>
                ))}
                <TableCell className="tabular-nums">{angka(r.totalKompetensi)}</TableCell>
                <TableCell className="font-semibold tabular-nums">{angka(r.nilaiAkhir)}</TableCell>
              </TableRow>
            ))}
            {rows.length === 0 && (
              <TableRow>
                <TableCell colSpan={9} className="py-8 text-center">
                  Tidak ada pegawai untuk pilihan ini.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
    </>
  );
}

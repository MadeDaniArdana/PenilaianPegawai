import { TombolEkspor } from "@/components/tombol-ekspor";
import Link from "next/link";
import { Batang } from "@/components/batang";
import { selectClass } from "@/components/field";
import { PilihPeriode } from "@/components/pilih-periode";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { requireRole } from "@/lib/rbac";
import { angka } from "@/modules/penilaian/label";
import { peringkat } from "@/modules/penilaian/peringkat";
import { nilaiPeriode, periodeBerdata, pilihPeriode } from "@/modules/penilaian/queries";
import { daftarUnit } from "@/modules/unit-kerja/service";

export default async function NilaiKompetensi({
  searchParams,
}: {
  searchParams: Promise<{ periode?: string; unit?: string }>;
}) {
  await requireRole("KEPEGAWAIAN");
  const params = await searchParams;
  const { periode, pilihan } = await pilihPeriode(params.periode ?? (await periodeBerdata()));
  if (!periode) return <p>Belum ada periode. Buat di menu Periode.</p>;
  const unit = await daftarUnit();
  const unitDipilih = unit.find((u) => u.id === params.unit);
  const rows = peringkat(
    (await nilaiPeriode(periode)).filter((r) => !unitDipilih || r.unitKerjaId === unitDipilih.id),
    "kompetensi",
  );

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
        Skala 0-100, dihitung dari data berstatus Diterima. Klik nama untuk melihat rincian per level.
      </p>
      <div className="kartu overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow>
              {["No", "Nama", "Jabatan", "Kompetensi", "Pelatihan", "Sertifikasi", "Prestasi", "Organisasi", "Pendidikan"].map((h) => (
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
                <TableCell className="w-56">
                  <Batang nilai={r.nilaiKompetensi} />
                </TableCell>
                {[r.nilaiPelatihan, r.nilaiSertifikasi, r.nilaiPrestasi, r.nilaiOrganisasi, r.nilaiPendidikan].map((n, j) => (
                  <TableCell key={j} className="tabular-nums">
                    {angka(n)}
                  </TableCell>
                ))}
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

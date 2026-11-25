import { TombolEkspor } from "@/components/tombol-ekspor";
import { Medal } from "lucide-react";
import { Batang } from "@/components/batang";
import { selectClass } from "@/components/field";
import { PilihPeriode } from "@/components/pilih-periode";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { requireRole } from "@/lib/rbac";
import { LABEL_PREDIKAT } from "@/modules/penilaian/label";
import { bacaUrut, nilaiUrut, peringkat, URUTAN } from "@/modules/penilaian/peringkat";
import { nilaiPeriode, periodeBerdata, pilihPeriode } from "@/modules/penilaian/queries";
import { daftarUnit } from "@/modules/unit-kerja/service";

export default async function Peringkat({
  searchParams,
}: {
  searchParams: Promise<{ periode?: string; unit?: string; urut?: string }>;
}) {
  await requireRole("KEPEGAWAIAN");
  const params = await searchParams;
  const urut = bacaUrut(params.urut);
  const { periode, pilihan } = await pilihPeriode(params.periode ?? (await periodeBerdata()));
  if (!periode) return <p>Belum ada periode. Buat di menu Periode.</p>;
  const unit = await daftarUnit();
  const unitDipilih = unit.find((u) => u.id === params.unit);
  const semua = (await nilaiPeriode(periode)).filter((r) => !unitDipilih || r.unitKerjaId === unitDipilih.id);
  const rows = peringkat(semua, urut);

  return (
    <>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <h1 className="mr-auto text-2xl font-semibold tracking-tight">Peringkat Pegawai</h1>
        <TombolEkspor jenis="peringkat" query={`periode=${periode.id}&unit=${unitDipilih?.id ?? ""}&urut=${urut}`} />
      </div>
      <PilihPeriode action="/peringkat" pilihan={pilihan} nilai={periode.id}>
        <select name="unit" aria-label="Unit Kerja" defaultValue={unitDipilih?.id ?? ""} className={`${selectClass} max-w-64`}>
          <option value="">Semua Unit Kerja</option>
          {unit.map((u) => (
            <option key={u.id} value={u.id}>
              {u.nama}
            </option>
          ))}
        </select>
        <select name="urut" aria-label="Urutkan menurut" defaultValue={urut} className={`${selectClass} max-w-56`}>
          {Object.entries(URUTAN).map(([v, label]) => (
            <option key={v} value={v}>
              {label}
            </option>
          ))}
        </select>
      </PilihPeriode>
      <p className="mb-2 text-muted-foreground">
        {periode.ditutup ? "Hasil saat periode ditutup." : "Posisi sementara."}
        {semua.length > rows.length && ` ${semua.length - rows.length} pegawai belum punya nilai kinerja dan tidak diperingkat.`}
      </p>
      <div className="kartu overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow>
              {["Peringkat", "Nama", "Unit Kerja", "Jabatan", URUTAN[urut], "Predikat"].map((h) => (
                <TableHead key={h}>{h}</TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((r, i) => (
              <TableRow key={r.pegawaiId} className="h-11">
                <TableCell>
                  <span className="flex items-center gap-1 font-semibold">
                    {i + 1}
                    {i < 3 && <Medal aria-hidden className="size-4 text-amber-500" />}
                  </span>
                </TableCell>
                <TableCell className="font-medium">{r.nama}</TableCell>
                <TableCell>{r.unitKerja}</TableCell>
                <TableCell>{r.jabatan}</TableCell>
                <TableCell className="w-64">
                  <Batang nilai={nilaiUrut(r, urut)} />
                </TableCell>
                <TableCell>{r.adaKinerja ? LABEL_PREDIKAT[r.predikat] : "-"}</TableCell>
              </TableRow>
            ))}
            {rows.length === 0 && (
              <TableRow>
                <TableCell colSpan={6} className="py-8 text-center">
                  Belum ada nilai pada periode ini. Pilih periode lain atau urutkan menurut nilai kompetensi.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
    </>
  );
}

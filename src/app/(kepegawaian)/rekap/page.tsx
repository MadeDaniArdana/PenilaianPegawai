import { selectClass } from "@/components/field";
import { TombolEkspor } from "@/components/tombol-ekspor";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { requireRole } from "@/lib/rbac";
import { angka, LABEL_PREDIKAT } from "@/modules/penilaian/label";
import { rekapNilai } from "@/modules/penilaian/rekap";
import { daftarPeriode } from "@/modules/periode/queries";
import { LABEL_SEMESTER } from "@/modules/periode/schema";
import { daftarUnit } from "@/modules/unit-kerja/service";

export default async function RekapNilai({
  searchParams,
}: {
  searchParams: Promise<{ periode?: string; unit?: string }>;
}) {
  await requireRole("KEPEGAWAIAN");
  const params = await searchParams;
  const [periode, unit] = await Promise.all([daftarPeriode(), daftarUnit()]);
  const periodeDipilih = periode.find((p) => p.id === params.periode);
  const unitDipilih = unit.find((u) => u.id === params.unit);
  const { baris, bobot } = await rekapNilai({ periodeId: periodeDipilih?.id, unitId: unitDipilih?.id });
  const query = `periode=${periodeDipilih?.id ?? ""}&unit=${unitDipilih?.id ?? ""}`;
  const kelompok = [
    ["Kualifikasi Pendidikan", bobot.pendidikan],
    ["Kompetensi", bobot.kompetensi],
    ["Kinerja", bobot.kinerja],
  ] as const;

  return (
    <>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <h1 className="mr-auto text-2xl font-semibold tracking-tight">Rekap Nilai</h1>
        <TombolEkspor jenis="rekap" query={query} />
      </div>
      <form key={query} action="/rekap" className="mb-3 flex flex-wrap items-center gap-2">
        <select name="periode" aria-label="Periode" defaultValue={periodeDipilih?.id ?? ""} className={`${selectClass} max-w-72`}>
          <option value="">Semua periode</option>
          {periode.map((p) => (
            <option key={p.id} value={p.id}>
              {p.tahunAkademik} {LABEL_SEMESTER[p.semester]}
            </option>
          ))}
        </select>
        <select name="unit" aria-label="Unit Kerja" defaultValue={unitDipilih?.id ?? ""} className={`${selectClass} max-w-64`}>
          <option value="">Semua Unit Kerja</option>
          {unit.map((u) => (
            <option key={u.id} value={u.id}>
              {u.nama}
            </option>
          ))}
        </select>
        <Button variant="outline" size="lg" className="h-11 sm:h-9">
          Tampilkan
        </Button>
      </form>
      <p className="mb-2 text-muted-foreground">
        {baris.length} baris. Hanya pegawai yang sudah punya nilai kinerja pada periode tersebut.
      </p>
      <div className="kartu overflow-hidden">
        <Table className="[&_td]:px-2 [&_th]:px-2">
          <TableHeader>
            <TableRow>
              {["Tahun Akademik", "Semester", "Nama Tendik", "Jabatan"].map((h) => (
                <TableHead key={h} rowSpan={2}>
                  {h}
                </TableHead>
              ))}
              {kelompok.map(([nama]) => (
                <TableHead key={nama} colSpan={2} className="border-l text-center">
                  {nama}
                </TableHead>
              ))}
              <TableHead rowSpan={2} className="border-l">
                Total Nilai
              </TableHead>
              <TableHead rowSpan={2}>Predikat</TableHead>
            </TableRow>
            <TableRow>
              {kelompok.flatMap(([nama, persen]) => [
                <TableHead key={`${nama}-nilai`} className="border-l text-right">
                  Nilai
                </TableHead>,
                <TableHead key={`${nama}-bobot`} className="text-right">
                  {persen}%
                </TableHead>,
              ])}
            </TableRow>
          </TableHeader>
          <TableBody>
            {baris.map((r) => (
              <TableRow key={r.kunci} className="h-11">
                <TableCell>{r.tahunAkademik}</TableCell>
                <TableCell>{r.semester}</TableCell>
                <TableCell className="font-medium">{r.nama}</TableCell>
                <TableCell className="min-w-48 whitespace-normal">{r.jabatan}</TableCell>
                {[
                  [r.pendidikan, r.pendidikanBobot],
                  [r.kompetensi, r.kompetensiBobot],
                  [r.kinerja, r.kinerjaBobot],
                ].flatMap(([nilai, berbobot], i) => [
                  <TableCell key={`${i}-n`} className="border-l text-right tabular-nums">
                    {angka(nilai)}
                  </TableCell>,
                  <TableCell key={`${i}-b`} className="text-right tabular-nums">
                    {angka(berbobot)}
                  </TableCell>,
                ])}
                <TableCell className="border-l text-right font-semibold tabular-nums">{angka(r.total)}</TableCell>
                <TableCell>{LABEL_PREDIKAT[r.predikat]}</TableCell>
              </TableRow>
            ))}
            {baris.length === 0 && (
              <TableRow>
                <TableCell colSpan={12} className="py-8 text-center">
                  Belum ada nilai untuk pilihan ini.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
    </>
  );
}

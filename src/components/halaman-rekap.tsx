import { FormFilter } from "@/components/form-filter";
import { selectClass } from "@/components/field";
import { RingkasanTahunan } from "@/components/ringkasan-tahun";
import { TombolEkspor } from "@/components/tombol-ekspor";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { angka, LABEL_KINERJA, LABEL_POTENSI, LABEL_PREDIKAT } from "@/modules/penilaian/label";
import { rekapNilai } from "@/modules/penilaian/rekap";
import { daftarPeriode } from "@/modules/periode/queries";
import { LABEL_SEMESTER } from "@/modules/periode/schema";
import { daftarUnit } from "@/modules/unit-kerja/service";

/**
 * Halaman Rekap Nilai dan Evaluasi memakai tabel yang sama. Evaluasi menambah kolom Kategori (`kategori`) dan
 * tombol di samping Ekspor (`aksi`). `params` memuat pilihan periode dan unit dari URL.
 */
export async function HalamanRekap({
  judul,
  action,
  jenis,
  params,
  kategori = false,
  aksi,
}: {
  judul: string;
  action: string;
  jenis: "rekap" | "penilaian";
  params: { periode?: string; unit?: string };
  kategori?: boolean;
  aksi?: React.ReactNode;
}) {
  const [periode, unit] = await Promise.all([daftarPeriode(), daftarUnit()]);
  const periodeDipilih = periode.find((p) => p.id === params.periode);
  const unitDipilih = unit.find((u) => u.id === params.unit);
  const { baris, bobot, tahunan, ringkasan } = await rekapNilai({ periodeId: periodeDipilih?.id, unitId: unitDipilih?.id });
  const query = `periode=${periodeDipilih?.id ?? ""}&unit=${unitDipilih?.id ?? ""}`;
  const kelompok = [
    ["Kualifikasi Pendidikan", bobot.pendidikan],
    ["Kompetensi", bobot.kompetensi],
    ["Kinerja", bobot.kinerja],
    ["Kedisiplinan", bobot.kedisiplinan ?? 0],
  ] as const;

  return (
    <>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <h1 className="mr-auto text-2xl font-semibold tracking-tight">{judul}</h1>
        <TombolEkspor jenis={jenis} query={query} />
        {aksi}
      </div>
      <FormFilter action={action} reset={false} className="mb-3 flex flex-wrap items-center gap-2">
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
      </FormFilter>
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
                <TableHead key={nama} colSpan={2} className="border-l">
                  {nama}
                </TableHead>
              ))}
              <TableHead rowSpan={2} className="border-l">
                Total Nilai
              </TableHead>
              <TableHead rowSpan={2}>Predikat</TableHead>
              {kategori && <TableHead rowSpan={2}>Kategori</TableHead>}
            </TableRow>
            <TableRow>
              {kelompok.flatMap(([nama, persen]) => [
                <TableHead key={`${nama}-nilai`} className="border-l">
                  Nilai
                </TableHead>,
                <TableHead key={`${nama}-bobot`}>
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
                  [r.kedisiplinan, r.kedisiplinanBobot],
                ].flatMap(([nilai, berbobot], i) => [
                  <TableCell key={`${i}-n`} className="border-l tabular-nums">
                    {angka(nilai)}
                  </TableCell>,
                  <TableCell key={`${i}-b`} className="tabular-nums">
                    {angka(berbobot)}
                  </TableCell>,
                ])}
                <TableCell className="border-l font-semibold tabular-nums">{angka(r.total)}</TableCell>
                <TableCell>{LABEL_PREDIKAT[r.predikat]}</TableCell>
                {kategori && (
                  <TableCell className="min-w-64 whitespace-normal">
                    Potensi {LABEL_POTENSI[r.tingkatPotensi]} / Kinerja {LABEL_KINERJA[r.tingkatKinerja]}
                  </TableCell>
                )}
              </TableRow>
            ))}
            {baris.length === 0 && (
              <TableRow>
                <TableCell colSpan={kategori ? 13 : 12} className="py-8 text-center">
                  Belum ada nilai untuk pilihan ini.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
      {tahunan && <RingkasanTahunan tahunan={tahunan} ringkasan={ringkasan} kategori={kategori} />}
    </>
  );
}

import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { angka, LABEL_PREDIKAT } from "@/modules/penilaian/label";
import type { BarisNilaiSatpam } from "@/modules/satpam/queries";
import { LABEL_JABATAN } from "@/modules/satpam/skor";

/** Tabel Rekap Nilai / Evaluasi satpam: sama dengan tendik (Pendidikan, Kompetensi, Kinerja, Kedisiplinan); beda di isi Kompetensi. */
export function TabelNilaiSatpam({ rows, peringkat = false }: { rows: BarisNilaiSatpam[]; peringkat?: boolean }) {
  const bobot = rows[0]?.bobot;
  const kelompok = [
    ["Kualifikasi Pendidikan", bobot?.pendidikan ?? 0],
    ["Kompetensi", bobot?.kompetensi ?? 0],
    ["Kinerja", bobot?.kinerja ?? 0],
    ["Kedisiplinan", bobot?.kedisiplinan ?? 0],
  ] as const;
  return (
    <div className="kartu overflow-hidden">
      <Table className="[&_td]:px-2 [&_th]:px-2">
        <TableHeader>
          <TableRow>
            {[peringkat ? "Peringkat" : "No", "Nama Satpam", "Jabatan", "Unit Kerja"].map((h) => (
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
          </TableRow>
          <TableRow>
            {kelompok.flatMap(([nama, persen]) => [
              <TableHead key={`${nama}-n`} className="border-l">
                Nilai
              </TableHead>,
              <TableHead key={`${nama}-b`}>{persen}%</TableHead>,
            ])}
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((r, i) => (
            <TableRow key={r.satpamId} className="h-11">
              <TableCell>{i + 1}</TableCell>
              <TableCell className="font-medium">{r.nama}</TableCell>
              <TableCell>{LABEL_JABATAN[r.jabatan]}</TableCell>
              <TableCell>{r.unitKerja}</TableCell>
              {[
                [r.pendidikan, r.pendidikanBobot],
                [r.kompetensi, r.kompetensiBobot],
                [r.kinerja, r.kinerjaBobot],
                [r.kedisiplinan, r.kedisiplinanBobot],
              ].flatMap(([nilai, berbobot], k) => [
                <TableCell key={`${k}-n`} className="border-l tabular-nums">
                  {angka(nilai)}
                </TableCell>,
                <TableCell key={`${k}-b`} className="tabular-nums">
                  {angka(berbobot)}
                </TableCell>,
              ])}
              <TableCell className="border-l font-semibold tabular-nums">{angka(r.total)}</TableCell>
              <TableCell>{LABEL_PREDIKAT[r.predikat]}</TableCell>
            </TableRow>
          ))}
          {rows.length === 0 && (
            <TableRow>
              <TableCell colSpan={13} className="py-8 text-center">
                Belum ada satpam dengan nilai kinerja pada periode ini. Isi di menu Kinerja.
              </TableCell>
            </TableRow>
          )}
        </TableBody>
      </Table>
    </div>
  );
}

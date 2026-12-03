import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { angka, LABEL_KINERJA, LABEL_POTENSI, LABEL_PREDIKAT } from "@/modules/penilaian/label";
import type { RingkasanTahun } from "@/modules/penilaian/rekap";

/** Tabel nilai per tendik pada periode Ganjil/Genap: total Ganjil, total Genap, jumlah, rata-rata, predikat. */
export function RingkasanTahunan({ tahunan, ringkasan, kategori = false }: { tahunan: string; ringkasan: RingkasanTahun[]; kategori?: boolean }) {
  if (!ringkasan.length) return null;
  return (
    <section className="mt-6">
      <h2 className="mb-2 font-semibold">Rekapitulasi Nilai Rata-rata Tahun Akademik {tahunan} (Ganjil/Genap)</h2>
      <div className="kartu overflow-hidden">
        <Table className="[&_td]:px-2 [&_th]:px-2">
          <TableHeader>
            <TableRow>
              {["Nama Tendik", "Jabatan", `Total Nilai ${tahunan} Ganjil`, `Total Nilai ${tahunan} Genap`, `Total Nilai TA ${tahunan}`, `Nilai Rata-rata TA ${tahunan}`, "Predikat", ...(kategori ? ["Kategori"] : [])].map((h) => (
                <TableHead key={h}>{h}</TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {[...Map.groupBy(ringkasan, (r) => r.unitKerja)]
              .sort(([a], [b]) => a.localeCompare(b, "id"))
              .flatMap(([unit, anggota]) => [
                <TableRow key={`unit-${unit}`} className="bg-accent">
                  <TableCell colSpan={kategori ? 8 : 7} className="font-semibold">
                    Unit Kerja: {unit}
                  </TableCell>
                </TableRow>,
                ...anggota.map((r, i) => (
                  <TableRow key={r.pegawaiId} className="h-11">
                    <TableCell className="font-medium">
                      {i + 1}. {r.nama}
                    </TableCell>
                    <TableCell className="min-w-40 whitespace-normal">{r.jabatan}</TableCell>
                    <TableCell className="tabular-nums">{r.ganjil === null ? "-" : angka(r.ganjil)}</TableCell>
                    <TableCell className="tabular-nums">{r.genap === null ? "-" : angka(r.genap)}</TableCell>
                    <TableCell className="tabular-nums">{angka(r.jumlah)}</TableCell>
                    <TableCell className="font-semibold tabular-nums">{angka(r.rata)}</TableCell>
                    <TableCell>{LABEL_PREDIKAT[r.predikat]}</TableCell>
                    {kategori && (
                      <TableCell className="min-w-64 whitespace-normal">
                        Potensi {LABEL_POTENSI[r.tingkatPotensi]} / Kinerja {LABEL_KINERJA[r.tingkatKinerja]}
                      </TableCell>
                    )}
                  </TableRow>
                )),
              ])}
          </TableBody>
        </Table>
      </div>
    </section>
  );
}

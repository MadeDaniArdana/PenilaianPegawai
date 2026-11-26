import { TombolEkspor } from "@/components/tombol-ekspor";
import { PilihPeriode } from "@/components/pilih-periode";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { requireRole } from "@/lib/rbac";
import { formatTanggal, hariIni } from "@/lib/tanggal";
import { angka, LABEL_KINERJA, LABEL_POTENSI, LABEL_PREDIKAT } from "@/modules/penilaian/label";
import { nilaiPeriode, pilihPeriode } from "@/modules/penilaian/queries";
import { TombolPenilaian } from "./tombol";

export default async function Evaluasi({ searchParams }: { searchParams: Promise<{ periode?: string }> }) {
  await requireRole("KEPEGAWAIAN");
  const { periode, nama, pilihan } = await pilihPeriode((await searchParams).periode);
  if (!periode) return <p>Belum ada periode. Buat di menu Periode.</p>;
  const rows = await nilaiPeriode(periode);
  const belum = rows.filter((r) => !r.adaKinerja).length;

  return (
    <>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <h1 className="mr-auto text-2xl font-semibold tracking-tight">Evaluasi</h1>
        <TombolEkspor jenis="penilaian" query={`periode=${periode.id}`} />
        {!periode.ditutup && (
          <TombolPenilaian periodeId={periode.id} nama={nama.replace(" (aktif)", "")} jumlah={rows.length} aktif={periode.aktif}
            belumBerakhir={periode.selesai > hariIni() ? formatTanggal(periode.selesai) : undefined}
          />
        )}
      </div>
      <PilihPeriode action="/penilaian" pilihan={pilihan} nilai={periode.id} />
      <p className="mb-2 text-muted-foreground">
        {periode.ditutup
          ? "Periode ditutup: nilai berikut adalah salinan saat penutupan."
          : `Nilai sementara, dihitung dari data berstatus Diterima.${belum ? ` ${belum} pegawai belum punya nilai kinerja.` : ""}`}
      </p>
      <div className="kartu overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow>
              {["Nama", "Jabatan", "Pendidikan", "Kompetensi", "Kinerja", "Total", "Predikat", "Kategori"].map((h, i) => (
                <TableHead key={h} className={i === 0 ? "sticky left-0 z-10" : undefined}>
                  {h}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((r) => (
              <TableRow key={r.pegawaiId} className="h-11">
                <TableCell className="sticky left-0 bg-card font-medium">{r.nama}</TableCell>
                <TableCell className="min-w-40 whitespace-normal">{r.jabatan}</TableCell>
                <TableCell>{angka(r.nilaiPendidikan)}</TableCell>
                <TableCell>{angka(r.nilaiKompetensi)}</TableCell>
                <TableCell>{r.adaKinerja ? angka(r.nilaiKinerja) : "Belum diinput"}</TableCell>
                <TableCell className="font-semibold">{r.adaKinerja ? angka(r.total) : "-"}</TableCell>
                <TableCell>{r.adaKinerja ? LABEL_PREDIKAT[r.predikat] : "-"}</TableCell>
                <TableCell>
                  {r.adaKinerja ? `Potensi ${LABEL_POTENSI[r.tingkatPotensi]} / Kinerja ${LABEL_KINERJA[r.tingkatKinerja]}` : "-"}
                </TableCell>
              </TableRow>
            ))}
            {rows.length === 0 && (
              <TableRow>
                <TableCell colSpan={8} className="py-8 text-center">
                  Tidak ada data evaluasi.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
    </>
  );
}

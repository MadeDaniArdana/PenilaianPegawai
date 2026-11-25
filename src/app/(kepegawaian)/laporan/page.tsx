import Link from "next/link";
import { inputClass, selectClass } from "@/components/field";
import { TombolEkspor } from "@/components/tombol-ekspor";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { requireRole } from "@/lib/rbac";
import { susunLaporan } from "@/modules/laporan/service";
import { daftarJabatan } from "@/modules/pegawai/queries";
import { LABEL_STATUS } from "@/modules/pegawai/schema";
import { KATEGORI } from "@/modules/pelatihan/schema";
import { daftarPeriode } from "@/modules/periode/queries";
import { LABEL_SEMESTER } from "@/modules/periode/schema";
import { LABEL_JENIS } from "@/modules/unit-kerja/schema";
import { daftarUnit } from "@/modules/unit-kerja/service";
import { LABEL_LEVEL } from "@/modules/validasi/tipe";

export default async function HalamanLaporan({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  await requireRole("KEPEGAWAIAN");
  const params = await searchParams;
  const jenis = params.laporan === "pelatihan" ? "pelatihan" : "pegawai";
  const [laporan, unit] = await Promise.all([susunLaporan(jenis, params), daftarUnit()]);

  const pilih = (name: string, label: string, opsi: [string, string][]) => ({ name, label, opsi });
  const unitKerja = pilih("unit", "Unit Kerja", unit.map((u) => [u.id, u.nama]));
  const pilihan =
    jenis === "pegawai"
      ? [
          pilih("jenis", "Jenis Unit", Object.entries(LABEL_JENIS)),
          unitKerja,
          pilih("jabatan", "Jabatan", (await daftarJabatan()).map((j) => [j, j])),
          pilih("status", "Status", Object.entries(LABEL_STATUS)),
        ]
      : [
          pilih("periode", "Periode", (await daftarPeriode()).map((p) => [p.id, `${p.tahunAkademik} ${LABEL_SEMESTER[p.semester]}`])),
          pilih("kategori", "Kategori", Object.entries(KATEGORI)),
          pilih("level", "Level", Object.entries(LABEL_LEVEL)),
          pilih("jenisUnit", "Jenis Unit", Object.entries(LABEL_JENIS)),
          unitKerja,
        ];

  const nama = [...pilihan.map((p) => p.name), ...(jenis === "pelatihan" ? ["jenisPelatihan"] : [])];
  const query = new URLSearchParams(nama.flatMap((n) => (params[n] ? [[n, params[n]]] : []))).toString();

  return (
    <>
      <h1 className="mb-3 text-2xl font-semibold tracking-tight">Laporan</h1>
      <nav aria-label="Jenis laporan" className="mb-3 flex gap-1 border-b">
        {[["pegawai", "Data Pegawai"], ["pelatihan", "Data Pelatihan"]].map(([v, label]) => (
          <Link
            key={v}
            href={`/laporan?laporan=${v}`}
            aria-current={v === jenis ? "page" : undefined}
            className={`flex min-h-11 items-center border-b-2 px-3 ${v === jenis ? "border-primary font-semibold text-primary" : "border-transparent text-muted-foreground hover:text-foreground"}`}
          >
            {label}
          </Link>
        ))}
      </nav>

      <form key={`${jenis}${query}`} action="/laporan" className="kartu mb-4 grid gap-2 p-3 sm:grid-cols-2 lg:grid-cols-6">
        <input type="hidden" name="laporan" value={jenis} />
        {pilihan.map((p) => (
          <select key={p.name} name={p.name} aria-label={p.label} defaultValue={params[p.name] ?? ""} className={selectClass}>
            <option value="">Semua {p.label}</option>
            {p.opsi.map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        ))}
        {jenis === "pelatihan" && (
          <Input name="jenisPelatihan" aria-label="Jenis pelatihan" placeholder="Jenis pelatihan..." defaultValue={params.jenisPelatihan} className={inputClass} />
        )}
        <Button size="lg" className="h-11 sm:h-9">
          Tampilkan
        </Button>
      </form>

      <div className="mb-2 flex flex-wrap items-center gap-2">
        <p className="mr-auto text-muted-foreground">
          {laporan.baris.length} baris. Pratinjau 10 baris pertama.{jenis === "pelatihan" && " Hanya data Diterima."}
        </p>
        <TombolEkspor jenis={jenis} query={query} />
      </div>
      <div className="kartu overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow>
              {laporan.kolom.map((c) => (
                <TableHead key={c.label}>{c.label}</TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {laporan.baris.slice(0, 10).map((b, i) => (
              <TableRow key={i}>
                {b.map((sel, j) => (
                  <TableCell key={j}>{sel}</TableCell>
                ))}
              </TableRow>
            ))}
            {laporan.baris.length === 0 && (
              <TableRow>
                <TableCell colSpan={laporan.kolom.length} className="py-8 text-center">
                  Tidak ada data untuk filter ini.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
    </>
  );
}

import Link from "next/link";
import { z } from "zod";
import { inputClass, selectClass } from "@/components/field";
import { TombolEkspor } from "@/components/tombol-ekspor";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { requireRole } from "@/lib/rbac";
import { rentangSama } from "@/lib/export/susun";
import { barisRekamJejak, KOLOM_REKAM_JEJAK as kolom } from "@/modules/laporan/rekam-jejak";
import { daftarUnit } from "@/modules/unit-kerja/service";

export default async function RekamJejakPegawai({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireRole("KEPEGAWAIAN");
  const f = z
    .object({ q: z.string().trim().max(100).catch(""), unit: z.uuid().optional().catch(undefined) })
    .parse(await searchParams);
  const [rows, unit] = await Promise.all([barisRekamJejak(f), daftarUnit()]);
  const baris = rows.map((r, i) => [String(i + 1), ...r.isi]);
  const query = new URLSearchParams(Object.entries(f).flatMap(([k, v]) => (v ? [[k, v]] : []))).toString();
  const grup = rentangSama(kolom.map((c, i) => c.grup ?? `-${i}`));
  const th = "border border-white/30 px-3 py-2 text-center font-semibold";

  return (
    <>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <h1 className="mr-auto text-2xl font-semibold tracking-tight">Rekam Jejak Pegawai</h1>
        <TombolEkspor jenis="rekam-jejak" query={query} />
      </div>
      <p className="mb-2 text-muted-foreground">
        Pendidikan, pelatihan, sertifikasi, prestasi, dan organisasi seluruh pegawai aktif. Hanya data Diterima.
      </p>
      <form key={query} action="/rekam-jejak-pegawai" className="kartu mb-4 grid gap-2 p-3 sm:grid-cols-[1fr_1fr_auto]">
        <Input name="q" aria-label="Cari nama" placeholder="Cari nama..." defaultValue={f.q} className={inputClass} />
        <select name="unit" aria-label="Unit Kerja" defaultValue={f.unit ?? ""} className={selectClass}>
          <option value="">Semua Unit Kerja</option>
          {unit.map((u) => (
            <option key={u.id} value={u.id}>
              {u.nama}
            </option>
          ))}
        </select>
        <div className="flex gap-2">
          <Button size="lg" className="h-11 sm:h-9">
            Terapkan
          </Button>
          <Button asChild variant="outline" size="lg" className="h-11 sm:h-9">
            <Link href="/rekam-jejak-pegawai">Reset</Link>
          </Button>
        </div>
      </form>

      {/* Digulir di dalam kartu, dengan judul kolom dan nama tetap terlihat. */}
      <div role="region" aria-label="Tabel rekam jejak" tabIndex={0} className="kartu max-h-[70vh] overflow-auto">
        <table className="border-separate border-spacing-0 text-sm">
          <thead className="sticky top-0 z-20 bg-sidebar text-white">
            <tr>
              {grup.map(([a, z]) => (
                <th
                  key={a}
                  scope={kolom[a].grup ? "colgroup" : "col"}
                  colSpan={z - a + 1}
                  rowSpan={kolom[a].grup ? 1 : 2}
                  className={`${th} ${a === 1 ? "left-0 bg-sidebar sm:sticky" : ""}`}
                >
                  {kolom[a].grup ?? kolom[a].label}
                </th>
              ))}
            </tr>
            <tr>
              {kolom.map(
                (c, i) =>
                  c.grup && (
                    <th key={i} scope="col" className={th}>
                      {c.label}
                    </th>
                  ),
              )}
            </tr>
          </thead>
          <tbody>
            {baris.map((b) => (
              <tr key={b[0]} className="align-top">
                {b.map((teks, i) => (
                  <td
                    key={i}
                    className={`border-r border-b px-3 py-2 whitespace-pre-line ${
                      i === 0 ? "text-center" : i === 1 ? "left-0 z-10 min-w-48 bg-card font-medium sm:sticky" : teks === "-" ? "text-center text-muted-foreground" : "min-w-48"
                    }`}
                  >
                    {teks}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        {!baris.length && <p className="p-6 text-center text-muted-foreground">Tidak ada pegawai yang cocok.</p>}
      </div>
    </>
  );
}

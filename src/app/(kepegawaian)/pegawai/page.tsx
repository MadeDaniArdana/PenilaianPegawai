import Link from "next/link";
import { inputClass, selectClass } from "@/components/field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { requireRole } from "@/lib/rbac";
import { daftarJabatan, daftarPegawai, PER_HALAMAN } from "@/modules/pegawai/queries";
import { filterSchema, LABEL_STATUS, STATUS } from "@/modules/pegawai/schema";
import { LABEL_JENIS, JENIS } from "@/modules/unit-kerja/schema";
import { daftarUnit } from "@/modules/unit-kerja/service";
import { TabelPegawai } from "./tabel";

export default async function DataPegawai({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireRole("KEPEGAWAIAN");
  const f = filterSchema.parse(await searchParams);
  const [{ rows, total }, unit, jabatan] = await Promise.all([daftarPegawai(f), daftarUnit(), daftarJabatan()]);

  const query = new URLSearchParams(
    Object.entries(f).flatMap(([k, v]) => (v === undefined || v === "" ? [] : [[k, String(v)]])),
  );
  const keHalaman = (hal: number) => {
    const q = new URLSearchParams(query);
    q.set("hal", String(hal));
    return `/pegawai?${q}`;
  };
  const jumlahHalaman = Math.max(1, Math.ceil(total / PER_HALAMAN));

  const pilihan = [
    { name: "jenis", label: "Jenis Unit", nilai: f.jenis, opsi: JENIS.map((j) => [j, LABEL_JENIS[j]]) },
    { name: "unit", label: "Unit Kerja", nilai: f.unit, opsi: unit.map((u) => [u.id, u.nama]) },
    { name: "jabatan", label: "Jabatan", nilai: f.jabatan, opsi: jabatan.map((j) => [j, j]) },
    { name: "status", label: "Status", nilai: f.status, opsi: STATUS.map((s) => [s, LABEL_STATUS[s]]) },
  ];

  return (
    <>
      <TabelPegawai
        filter={
          // Formulir GET biasa: filter ada di URL, tanpa JavaScript tambahan.
          <form key={query.toString()} action="/pegawai" className="kartu mb-4 grid gap-2 p-3 sm:grid-cols-2 lg:grid-cols-6">
            <Input name="q" aria-label="Cari nama atau NIK" placeholder="Cari nama atau NIK..." defaultValue={f.q} className={inputClass} />
            {pilihan.map((p) => (
              <select key={p.name} name={p.name} aria-label={p.label} defaultValue={p.nilai ?? ""} className={selectClass}>
                <option value="">Semua {p.label}</option>
                {p.opsi.map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            ))}
            <div className="flex gap-2">
              <input type="hidden" name="sort" value={f.sort} />
              <input type="hidden" name="arah" value={f.arah} />
              <Button size="lg" className="h-11 sm:h-9">
                Terapkan
              </Button>
              <Button asChild variant="outline" size="lg" className="h-11 sm:h-9">
                <Link href="/pegawai">Reset</Link>
              </Button>
            </div>
          </form>
        }
        rows={rows}
        total={total}
        awalNomor={(f.hal - 1) * PER_HALAMAN}
        unit={unit.map((u) => ({ value: u.id, label: u.nama }))}
        sort={f.sort}
        arah={f.arah}
        query={query.toString()}
      />

      <nav aria-label="Paginasi" className="mt-3 flex items-center justify-end gap-2">
        {f.hal > 1 && (
          <Button asChild variant="outline" size="lg">
            <Link href={keHalaman(f.hal - 1)}>Sebelumnya</Link>
          </Button>
        )}
        <span>
          Halaman {f.hal} dari {jumlahHalaman}
        </span>
        {f.hal < jumlahHalaman && (
          <Button asChild variant="outline" size="lg">
            <Link href={keHalaman(f.hal + 1)}>Berikutnya</Link>
          </Button>
        )}
      </nav>
    </>
  );
}

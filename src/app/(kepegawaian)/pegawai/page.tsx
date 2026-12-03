import { KendaliHalamanUrl } from "@/components/paginasi";
import { inputClass, selectClass } from "@/components/field";
import { FormFilter } from "@/components/form-filter";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { requireRole } from "@/lib/rbac";
import { daftarJabatan, daftarPegawai } from "@/modules/pegawai/queries";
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
    Object.entries(f).flatMap(([k, v]) => (v === undefined || v === "" || k === "hal" || k === "per" ? [] : [[k, String(v)]])),
  );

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
          <FormFilter action="/pegawai" className="kartu mb-4 grid gap-2 p-3 sm:grid-cols-2 lg:grid-cols-6">
            <input type="hidden" name="sort" value={f.sort} />
            <input type="hidden" name="arah" value={f.arah} />
            <input type="hidden" name="per" value={f.per} />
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
          </FormFilter>
        }
        rows={rows}
        total={total}
        awalNomor={(f.hal - 1) * f.per}
        unit={unit.map((u) => ({ value: u.id, label: u.nama }))}
        jabatan={jabatan}
        sort={f.sort}
        arah={f.arah}
        query={query.toString()}
      />

      <KendaliHalamanUrl basis="/pegawai" query={query.toString()} total={total} hal={f.hal} per={f.per} />
    </>
  );
}

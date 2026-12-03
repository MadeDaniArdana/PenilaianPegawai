import { TombolEkspor } from "@/components/tombol-ekspor";
import { inputClass, selectClass } from "@/components/field";
import { FormFilter } from "@/components/form-filter";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { requireRole } from "@/lib/rbac";
import { LABEL_STATUS, STATUS } from "@/modules/pegawai/schema";
import { daftarSatpam } from "@/modules/satpam/queries";
import { db } from "@/lib/db";
import { LABEL_TIM, NAMA_TIM } from "@/modules/satpam/skor";
import { TabelSatpam } from "./tabel";

export default async function DataSatpam({ searchParams }: { searchParams: Promise<{ q?: string; tim?: string; status?: string }> }) {
  await requireRole("KEPEGAWAIAN");
  const f = await searchParams;
  const [rows, unit] = await Promise.all([daftarSatpam(f), db.unitKerjaSatpam.findMany({ orderBy: [{ tim: "asc" }, { nama: "asc" }] })]);
  return (
    <>
      <TabelSatpam
        rows={rows}
        unitOpsi={unit.map((u) => ({ value: u.id, label: `${NAMA_TIM[u.tim]} - ${u.nama}` }))}
        aksi={<TombolEkspor jenis="satpam" query={new URLSearchParams(Object.entries(f).flatMap(([k, v]) => (v ? [[k, v]] : []))).toString()} />}
        filter={
          <FormFilter action="/satpam/data" className="kartu mb-4 grid gap-2 p-3 sm:grid-cols-2 lg:grid-cols-4">
            <Input name="q" aria-label="Cari nama atau NIK" placeholder="Cari nama atau NIK..." defaultValue={f.q} className={inputClass} />
            <select name="tim" aria-label="Tim" defaultValue={f.tim ?? ""} className={selectClass}>
              <option value="">Semua Tim</option>
              {Object.entries(LABEL_TIM).map(([v, label]) => (
                <option key={v} value={v}>
                  {label}
                </option>
              ))}
            </select>
            <select name="status" aria-label="Status" defaultValue={f.status ?? ""} className={selectClass}>
              <option value="">Semua Status</option>
              {STATUS.map((s) => (
                <option key={s} value={s}>
                  {LABEL_STATUS[s]}
                </option>
              ))}
            </select>
          </FormFilter>
        }
      />
    </>
  );
}

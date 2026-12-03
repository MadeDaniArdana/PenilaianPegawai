import { notFound } from "next/navigation";
import { z } from "zod";
import { inputClass, selectClass } from "@/components/field";
import { DaftarRekam } from "@/components/rekam/daftar";
import { Input } from "@/components/ui/input";
import { TombolEkspor } from "@/components/tombol-ekspor";
import { requireRole } from "@/lib/rbac";
import type { JenisLaporan } from "@/modules/laporan/service";
import { daftarPeriode } from "@/modules/periode/queries";
import { LABEL_SEMESTER } from "@/modules/periode/schema";
import { LABEL_JENIS } from "@/modules/unit-kerja/schema";
import { daftarUnit } from "@/modules/unit-kerja/service";
import { cariJenis } from "@/modules/validasi/jenis";
import { pilihanPeserta, rekamSemua } from "@/modules/validasi/queries";
import { kunci, LABEL_STATUS_VALIDASI } from "@/modules/validasi/tipe";
import { FormFilter } from "@/components/form-filter";
import { KendaliHalamanUrl } from "@/components/paginasi";

export default async function DataRekam({
  params,
  searchParams,
}: {
  params: Promise<{ jenis: string }>;
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  await requireRole("KEPEGAWAIAN");
  const def = cariJenis((await params).jenis);
  if (!def) notFound();

  const opsi = (nama: string) => def.isian.find((f) => f.name === nama)?.opsi;
  const sah = (o: Record<string, string> | undefined) =>
    z.string().refine((v) => !!o?.[v]).optional().catch(undefined);
  const f = z
    .object({
      q: z.string().trim().max(100).catch(""),
      status: sah(LABEL_STATUS_VALIDASI),
      unit: z.uuid().optional().catch(undefined),
      kategori: sah(opsi("kategori")),
      level: sah(opsi("level")),
      jenisUnit: sah(LABEL_JENIS),
      jenisPelatihan: z.string().trim().max(150).optional().catch(undefined),
      periode: z.uuid().optional().catch(undefined),
      hal: z.coerce.number().int().min(1).max(10_000).catch(1),
      per: z.coerce.number().refine((v) => [10, 25, 50, 100].includes(v)).catch(25),
    })
    .parse(await searchParams);

  const periode = await daftarPeriode();
  const rentang = periode.find((x) => x.id === f.periode);
  const [{ rows, total }, unit, peserta] = await Promise.all([
    rekamSemua(def.slug, { ...f, rentang }, f.hal, f.per),
    daftarUnit(),
    pilihanPeserta(),
  ]);
  const pelatihan = def.slug === "pelatihan";
  const sisaQuery = new URLSearchParams(Object.entries(f).flatMap(([k, v]) => (v && k !== "hal" && k !== "per" ? [[k, String(v)]] : []))).toString();

  const pilihan = [
    { name: "status", label: "Status", nilai: f.status, opsi: kunci(LABEL_STATUS_VALIDASI).map((s) => [s, LABEL_STATUS_VALIDASI[s]]) },
    { name: "jenisUnit", label: "Jenis Unit", nilai: f.jenisUnit, opsi: Object.entries(LABEL_JENIS) },
    { name: "unit", label: "Unit Kerja", nilai: f.unit, opsi: unit.map((u) => [u.id, u.nama]) },
    ...(pelatihan
      ? [{ name: "periode", label: "Periode", nilai: f.periode, opsi: periode.map((x) => [x.id, `${x.tahunAkademik} ${LABEL_SEMESTER[x.semester]}`]) }]
      : []),
    ...(["kategori", "level"] as const).flatMap((nama) => {
      const o = opsi(nama);
      return o ? [{ name: nama, label: nama === "kategori" ? "Kategori" : "Level", nilai: f[nama], opsi: Object.entries(o) }] : [];
    }),
  ];

  return (
    <>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <h1 className="mr-auto text-2xl font-semibold tracking-tight">Data {def.label}</h1>
        <TombolEkspor jenis={def.slug as JenisLaporan} query={sisaQuery} />
      </div>
      <p className="mb-2 text-muted-foreground">Ekspor memakai filter di bawah dan hanya memuat data Diverifikasi.</p>
      <FormFilter action={`/data/${def.slug}`} className="kartu mb-4 grid gap-2 p-3 sm:grid-cols-2 lg:grid-cols-6">
        <input type="hidden" name="per" value={f.per} />
        <Input name="q" aria-label="Cari peserta atau nama" placeholder="Cari peserta atau nama..." defaultValue={f.q} className={inputClass} />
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
        {pelatihan && (
          <Input name="jenisPelatihan" aria-label="Jenis pelatihan" placeholder="Jenis pelatihan..." defaultValue={f.jenisPelatihan} className={inputClass} />
        )}
      </FormFilter>
      <p className="mb-2 text-muted-foreground">{total} data ditemukan</p>

      <DaftarRekam key={def.slug} slug={def.slug} rows={rows} admin peserta={peserta} />

      <KendaliHalamanUrl basis={`/data/${def.slug}`} query={sisaQuery} total={total} hal={f.hal} per={f.per} />
    </>
  );
}

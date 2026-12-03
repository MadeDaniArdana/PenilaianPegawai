import { TombolEkspor } from "@/components/tombol-ekspor";
import Link from "next/link";
import { inputClass, selectClass } from "@/components/field";
import { FormFilter } from "@/components/form-filter";
import { Paginasi } from "@/components/paginasi";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { rentangSama } from "@/lib/export/susun";
import { requireRole } from "@/lib/rbac";
import { barisRekamJejakSatpam, kompetensiSatpam, satpamAktif } from "@/modules/satpam/queries";
import { LABEL_JABATAN, LABEL_TIM } from "@/modules/satpam/skor";
import { KelolaKompetensi } from "./kelola";

// Sama dengan Rekam Jejak Pegawai (Pendidikan), dengan kelompok Kompetensi menggantikan Pelatihan sampai Organisasi.
const KOLOM: { label: string; grup?: string }[] = [
  { label: "No" },
  { label: "NIK" },
  { label: "Nama Satpam" },
  { label: "Jabatan" },
  { label: "Jurusan", grup: "Pendidikan" },
  { label: "Asal Sekolah/Perguruan Tinggi", grup: "Pendidikan" },
  { label: "Tes Fisik", grup: "Kompetensi" },
  { label: "Bela Diri", grup: "Kompetensi" },
  { label: "Driver", grup: "Kompetensi" },
  { label: "Azan", grup: "Kompetensi" },
  { label: "Kelistrikan", grup: "Kompetensi" },
];

export default async function RekamJejakSatpam({ searchParams }: { searchParams: Promise<{ q?: string; tim?: string }> }) {
  await requireRole("KEPEGAWAIAN");
  const f = await searchParams;
  const [rows, kompetensi, satpam] = await Promise.all([barisRekamJejakSatpam(f), kompetensiSatpam(), satpamAktif()]);
  const baris = rows.map((r, i) => [String(i + 1), r.nik, r.nama, LABEL_JABATAN[r.jabatan], ...r.isi]);
  const grup = rentangSama(KOLOM.map((c, i) => c.grup ?? `-${i}`));
  const th = "border border-white/30 px-3 py-2 text-center font-semibold";
  const query = new URLSearchParams(Object.entries(f).flatMap(([k, v]) => (v ? [[k, v]] : []))).toString();

  return (
    <>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <h1 className="mr-auto text-2xl font-semibold tracking-tight">Rekam Jejak Satpam</h1>
        <TombolEkspor jenis="satpam-rekam-jejak" query={query} />
      </div>
      <p className="mb-2 text-muted-foreground">
        Pendidikan dan kompetensi seluruh satpam aktif. Data kompetensi diinput di bagian Data Kompetensi di bawah tabel; bukti (misalnya SIM C) boleh dikosongkan.
      </p>
      <FormFilter action="/satpam/rekam-jejak" className="kartu mb-4 grid gap-2 p-3 sm:grid-cols-[1fr_1fr_auto]">
        <Input name="q" aria-label="Cari nama" placeholder="Cari nama..." defaultValue={f.q} className={inputClass} />
        <select name="tim" aria-label="Tim" defaultValue={f.tim ?? ""} className={selectClass}>
          <option value="">Semua Tim</option>
          {Object.entries(LABEL_TIM).map(([v, label]) => (
            <option key={v} value={v}>
              {label}
            </option>
          ))}
        </select>
      </FormFilter>

      {/* Digulir di dalam kartu, dengan judul kolom dan nama tetap terlihat. */}
      <Paginasi>
      <div role="region" aria-label="Tabel rekam jejak satpam" tabIndex={0} className="kartu max-h-[70vh] overflow-auto">
        <table className="border-separate border-spacing-0 text-sm">
          <thead className="sticky top-0 z-20 bg-sidebar text-white">
            <tr>
              {grup.map(([a, z]) => (
                <th
                  key={a}
                  scope={KOLOM[a].grup ? "colgroup" : "col"}
                  colSpan={z - a + 1}
                  rowSpan={KOLOM[a].grup ? 1 : 2}
                  className={`${th} ${a === 2 ? "left-0 bg-sidebar sm:sticky" : ""}`}
                >
                  {KOLOM[a].grup ?? KOLOM[a].label}
                </th>
              ))}
            </tr>
            <tr>
              {KOLOM.map(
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
                      i === 0 ? "text-center" : i === 2 ? "left-0 z-10 min-w-48 bg-card font-medium sm:sticky" : teks === "-" ? "text-center text-muted-foreground" : "min-w-40"
                    }`}
                  >
                    {teks}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        {!baris.length && <p className="p-6 text-center text-muted-foreground">Tidak ada satpam yang cocok.</p>}
      </div>
      </Paginasi>

      <KelolaKompetensi rows={kompetensi} satpam={satpam.map((s) => ({ value: s.id, label: `${s.nama} (${s.nik})` }))} />
    </>
  );
}

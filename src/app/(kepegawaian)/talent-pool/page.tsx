import Link from "next/link";
import { selectClass } from "@/components/field";
import { PilihPeriode } from "@/components/pilih-periode";
import { requireRole } from "@/lib/rbac";
import { angka, LABEL_KINERJA, LABEL_POTENSI, TINGKAT_KINERJA, TINGKAT_POTENSI } from "@/modules/penilaian/label";
import { nilaiPeriode, pilihPeriode } from "@/modules/penilaian/queries";
import { susunMatriks } from "@/modules/talent-pool/matriks";
import { daftarUnit } from "@/modules/unit-kerja/service";

export default async function TalentPool({
  searchParams,
}: {
  searchParams: Promise<{ periode?: string; unit?: string; sel?: string }>;
}) {
  await requireRole("KEPEGAWAIAN");
  const params = await searchParams;
  const { periode, pilihan } = await pilihPeriode(params.periode);
  if (!periode) return <p>Belum ada periode. Buat di menu Periode.</p>;
  const unit = await daftarUnit();
  const unitDipilih = unit.find((u) => u.id === params.unit);

  const rows = (await nilaiPeriode(periode)).filter((r) => !unitDipilih || r.unitKerjaId === unitDipilih.id);
  const matriks = susunMatriks(rows);
  const tanpaKinerja = rows.filter((r) => !r.adaKinerja).length;
  const [p, k] = (params.sel ?? "").split("-").map(Number);
  const dipilih = matriks[p]?.[k];
  const tautan = (sel: string) =>
    `/talent-pool?${new URLSearchParams({ periode: periode.id, unit: unitDipilih?.id ?? "", sel })}`;

  return (
    <>
      <h1 className="mb-3 text-2xl font-semibold tracking-tight">Talent Pool</h1>
      <PilihPeriode action="/talent-pool" pilihan={pilihan} nilai={periode.id}>
        <select name="unit" aria-label="Unit Kerja" defaultValue={unitDipilih?.id ?? ""} className={`${selectClass} max-w-64`}>
          <option value="">Semua Unit Kerja</option>
          {unit.map((u) => (
            <option key={u.id} value={u.id}>
              {u.nama}
            </option>
          ))}
        </select>
      </PilihPeriode>
      <p className="mb-2 text-muted-foreground">
        {periode.ditutup ? "Hasil saat periode ditutup." : "Posisi sementara."}
        {tanpaKinerja > 0 && ` ${tanpaKinerja} pegawai belum punya nilai kinerja dan tidak ditempatkan.`} Klik angka untuk
        melihat daftar nama.
      </p>

      <div className="kartu overflow-x-auto p-3">
        <table className="w-full min-w-xl border-collapse text-center">
          <caption className="sr-only">Matriks potensi dan kinerja</caption>
          <thead>
            <tr>
              <th className="border p-2">Potensi \ Kinerja</th>
              {TINGKAT_KINERJA.map((t) => (
                <th key={t} scope="col" className="border p-2">
                  {LABEL_KINERJA[t]}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {/* Potensi tertinggi di baris atas */}
            {[3, 2, 1, 0].map((i) => (
              <tr key={i}>
                <th scope="row" className="border p-2">
                  {LABEL_POTENSI[TINGKAT_POTENSI[i]]}
                </th>
                {matriks[i].map((isi, j) => (
                  <td key={j} className={`border ${params.sel === `${i}-${j}` ? "bg-muted" : ""}`}>
                    <Link
                      href={tautan(`${i}-${j}`)}
                      aria-label={`Potensi ${LABEL_POTENSI[TINGKAT_POTENSI[i]]} / Kinerja ${LABEL_KINERJA[TINGKAT_KINERJA[j]]}: ${isi.length} pegawai`}
                      className="flex min-h-14 items-center justify-center text-xl font-semibold hover:bg-muted"
                    >
                      {isi.length}
                    </Link>
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {dipilih && (
        <section className="mt-4">
          <h2 className="mb-2 font-semibold">
            Potensi {LABEL_POTENSI[TINGKAT_POTENSI[p]]} / Kinerja {LABEL_KINERJA[TINGKAT_KINERJA[k]]} ({dipilih.length})
          </h2>
          <ul className="grid gap-1">
            {dipilih.map((r) => (
              <li key={r.pegawaiId}>
                <strong>{r.nama}</strong> · {r.unitKerja} · Potensi {angka(r.potensi)}, Kinerja {angka(r.nilaiKinerja)}, Total{" "}
                {angka(r.total)}
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}

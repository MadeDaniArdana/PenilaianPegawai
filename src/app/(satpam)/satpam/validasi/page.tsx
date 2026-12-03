import Link from "next/link";
import { requireRole } from "@/lib/rbac";
import { antreanValidasiSatpam } from "@/modules/satpam/queries";
import { LABEL_TIM } from "@/modules/satpam/skor";
import { KeputusanSatpam } from "./keputusan";

const LABEL = { pendidikan: "Pendidikan", kompetensi: "Kompetensi" } as const;

export default async function ValidasiSatpam({ searchParams }: { searchParams: Promise<{ jenis?: string; id?: string }> }) {
  await requireRole("KEPEGAWAIAN");
  const { jenis, id } = await searchParams;
  const antrean = await antreanValidasiSatpam();
  // Tanpa pilihan (atau item sudah diputuskan): buka yang teratas.
  const dipilih = antrean.find((b) => b.id === id && b.jenis === jenis) ?? antrean[0];

  return (
    <>
      <h1 className="mb-3 text-2xl font-semibold tracking-tight">Validasi Satpam ({antrean.length} menunggu)</h1>
      <p className="mb-3 text-muted-foreground">Data pendidikan dan kompetensi yang diinput satpam sendiri. Tes Fisik hanya diinput Kepegawaian, tidak lewat sini.</p>
      {!dipilih ? (
        <p className="kartu p-8 text-center">Tidak ada data yang menunggu validasi.</p>
      ) : (
        <div className="grid items-start gap-4 lg:grid-cols-[20rem_1fr]">
          <ul aria-label="Daftar menunggu" className="kartu max-h-[70vh] overflow-y-auto">
            {antrean.map((b) => {
              const aktif = b.id === dipilih.id;
              return (
                <li key={b.id} className="border-b last:border-0">
                  <Link
                    href={`/satpam/validasi?jenis=${b.jenis}&id=${b.id}`}
                    aria-current={aktif ? "true" : undefined}
                    className={`block min-h-11 p-3 ${aktif ? "border-l-4 border-primary bg-accent" : "hover:bg-muted"}`}
                  >
                    <strong>{b.nama}</strong>
                    <span className="block">
                      {LABEL[b.jenis]}: {b.ringkas}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
          <section aria-label="Detail" className="kartu grid gap-2 p-5">
            <h2 className="font-semibold">{LABEL[dipilih.jenis]}</h2>
            <dl className="grid grid-cols-[minmax(7rem,auto)_1fr] gap-x-4 gap-y-1">
              <dt className="text-muted-foreground">Satpam</dt>
              <dd>
                {dipilih.nama} ({dipilih.nik})
              </dd>
              <dt className="text-muted-foreground">Tim</dt>
              <dd>{LABEL_TIM[dipilih.tim]}</dd>
              <dt className="text-muted-foreground">Data</dt>
              <dd className="break-words">{dipilih.ringkas}</dd>
              {dipilih.berkas.map(([label, b]) => (
                <div key={label} className="contents">
                  <dt className="text-muted-foreground">{label}</dt>
                  <dd>
                    {b ? (
                      <a className="underline" href={`/api/berkas/${b.id}`}>
                        {b.namaAsli}
                      </a>
                    ) : (
                      <span className="text-muted-foreground">Tidak ada</span>
                    )}
                  </dd>
                </div>
              ))}
            </dl>
            <KeputusanSatpam key={dipilih.id} jenis={dipilih.jenis} id={dipilih.id} />
          </section>
        </div>
      )}
    </>
  );
}

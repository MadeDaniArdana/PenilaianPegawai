import Link from "next/link";
import { DetailRekam } from "@/components/rekam/detail";
import { requireRole } from "@/lib/rbac";
import { defJenis } from "@/modules/validasi/jenis";
import { antreanValidasi } from "@/modules/validasi/queries";
import { Keputusan } from "./keputusan";

export default async function Validasi({
  searchParams,
}: {
  searchParams: Promise<{ jenis?: string; id?: string }>;
}) {
  await requireRole("KEPEGAWAIAN");
  const { jenis, id } = await searchParams;
  const antrean = await antreanValidasi();
  // Tanpa pilihan (atau item sudah diputuskan): buka yang teratas.
  const dipilih = antrean.find((b) => b.id === id && b.slug === jenis) ?? antrean[0];

  return (
    <>
      <h1 className="mb-3 text-2xl font-semibold tracking-tight">Validasi ({antrean.length} menunggu)</h1>
      {!dipilih ? (
        <p className="kartu p-8 text-center">Tidak ada item yang menunggu validasi.</p>
      ) : (
        <div className="grid items-start gap-4 lg:grid-cols-[20rem_1fr]">
          <ul aria-label="Daftar menunggu" className="kartu max-h-[70vh] overflow-y-auto">
            {antrean.map((b) => {
              const aktif = b.id === dipilih.id;
              return (
                <li key={b.id} className="border-b last:border-0">
                  <Link
                    href={`/validasi?jenis=${b.slug}&id=${b.id}`}
                    aria-current={aktif ? "true" : undefined}
                    className={`block min-h-11 p-3 ${aktif ? "border-l-4 border-primary bg-accent" : "hover:bg-muted"}`}
                  >
                    <strong>{b.pegawai}</strong>
                    <span className="block">
                      {defJenis(b.slug).label}: {defJenis(b.slug).judul(b.nilai)}
                    </span>
                    <span className="text-xs text-muted-foreground">Diajukan {b.diajukan}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
          <section aria-label="Detail" className="kartu p-5">
            <DetailRekam def={defJenis(dipilih.slug)} baris={dipilih} />
            <Keputusan key={dipilih.id} slug={dipilih.slug} id={dipilih.id} versi={dipilih.versi} />
          </section>
        </div>
      )}
    </>
  );
}

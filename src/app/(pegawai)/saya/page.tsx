import Link from "next/link";
import { Button } from "@/components/ui/button";
import { requirePegawai } from "@/lib/rbac";
import { defJenis } from "@/modules/validasi/jenis";
import { ringkasanRekam } from "@/modules/validasi/queries";
import { LABEL_STATUS_VALIDASI, kunci } from "@/modules/validasi/tipe";

export default async function BerandaPegawai() {
  const sesi = await requirePegawai();
  const ringkasan = await ringkasanRekam(sesi.pegawaiId);
  const ditolak = ringkasan.flatMap((r) => r.rows.filter((b) => b.status === "DITOLAK"));

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="mr-auto text-2xl font-semibold tracking-tight">Beranda</h1>
        <Button asChild size="lg">
          <Link href="/rekam-jejak?tab=pelatihan&tambah=1">+ Tambah Pelatihan</Link>
        </Button>
      </div>

      {ditolak.length > 0 && (
        <section className="rounded-xl border border-red-300 bg-red-50 p-4 text-red-900">
          <h2 className="mb-2 font-semibold">{ditolak.length} item ditolak dan perlu diperbaiki</h2>
          <ul className="grid gap-1">
            {ditolak.map((b) => (
              <li key={b.id}>
                <Link className="underline" href={`/rekam-jejak?tab=${b.slug}`}>
                  {defJenis(b.slug).judul(b.nilai)}
                </Link>
                : {b.catatan}
              </li>
            ))}
          </ul>
        </section>
      )}

      <section>
        <h2 className="mb-2 font-semibold">Kelengkapan data</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {ringkasan.map((r) => (
            <Link key={r.slug} href={`/rekam-jejak?tab=${r.slug}`} className="kartu p-4 transition hover:border-primary hover:shadow-md">
              <div className="text-muted-foreground">{r.label}</div>
              <div className="text-2xl font-semibold">{r.rows.length || "Belum diisi"}</div>
              <div className="text-xs">
                {kunci(LABEL_STATUS_VALIDASI)
                  .map((s) => [s, r.rows.filter((b) => b.status === s).length] as const)
                  .filter(([, n]) => n > 0)
                  .map(([s, n]) => `${n} ${LABEL_STATUS_VALIDASI[s]}`)
                  .join(" · ")}
              </div>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}

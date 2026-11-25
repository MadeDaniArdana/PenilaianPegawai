import Link from "next/link";
import { DaftarRekam } from "@/components/rekam/daftar";
import { TombolEkspor } from "@/components/tombol-ekspor";
import { requirePegawai } from "@/lib/rbac";
import { cariJenis, DAFTAR_JENIS } from "@/modules/validasi/jenis";
import { rekamMilik } from "@/modules/validasi/queries";

export default async function RekamJejak({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string; tambah?: string }>;
}) {
  const sesi = await requirePegawai();
  const { tab, tambah } = await searchParams;
  const def = cariJenis(tab ?? "") ?? DAFTAR_JENIS[0];
  // Hanya pegawaiId dari sesi; parameter URL cuma memilih tab.
  const rows = await rekamMilik(def.slug, sesi.pegawaiId);

  return (
    <>
      <h1 className="mb-3 text-2xl font-semibold tracking-tight">Rekam Jejak Saya</h1>
      <nav aria-label="Jenis rekam jejak" className="mb-3 flex gap-1 overflow-x-auto border-b">
        {DAFTAR_JENIS.map((d) => (
          <Link
            key={d.slug}
            href={`/rekam-jejak?tab=${d.slug}`}
            aria-current={d.slug === def.slug ? "page" : undefined}
            className={`flex min-h-11 shrink-0 items-center border-b-2 px-3 ${d.slug === def.slug ? "border-primary font-semibold text-primary" : "border-transparent text-muted-foreground hover:text-foreground"}`}
          >
            {d.label}
          </Link>
        ))}
      </nav>
      {def.slug === "pelatihan" && (
        <div className="mb-2 flex items-center justify-end gap-2">
          <span className="text-muted-foreground">Data Diterima milik Anda:</span>
          <TombolEkspor jenis="pelatihan" query="" />
        </div>
      )}
      <DaftarRekam
        key={`${def.slug}-${tambah ?? ""}`}
        slug={def.slug}
        rows={rows}
        admin={false}
        namaSendiri={sesi.nama}
        bukaTambah={tambah === "1"}
      />
    </>
  );
}

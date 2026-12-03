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
  // Hanya pegawaiId dari sesi; parameter URL cuma memilih jenis (menu di sidebar).
  const rows = await rekamMilik(def.slug, sesi.pegawaiId);

  return (
    <>
      <h1 className="mb-3 text-2xl font-semibold tracking-tight">{def.label}</h1>
      {def.slug === "pelatihan" && (
        <div className="mb-2 flex items-center justify-end gap-2">
          <span className="text-muted-foreground">Data Diverifikasi milik Anda:</span>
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

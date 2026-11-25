import Link from "next/link";
import { requireRole } from "@/lib/rbac";
import { jumlahPegawaiAktif } from "@/modules/pegawai/queries";
import { labelPeriodeAktif } from "@/modules/periode/queries";
import { jumlahMenunggu, pegawaiBelumMengisi } from "@/modules/validasi/queries";

export default async function Beranda() {
  await requireRole("KEPEGAWAIAN");
  const kartu = [
    { judul: "Pegawai aktif", isi: await jumlahPegawaiAktif(), href: "/pegawai?status=AKTIF" },
    { judul: "Validasi menunggu", isi: await jumlahMenunggu(), href: "/validasi" },
    { judul: "Pegawai belum mengisi data", isi: await pegawaiBelumMengisi(), href: "/pegawai?status=AKTIF" },
    { judul: "Periode aktif", isi: await labelPeriodeAktif(), href: "/konfigurasi/periode" },
  ];
  return (
    <>
      <h1 className="mb-4 text-xl font-semibold">Beranda</h1>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {kartu.map((k) => (
          <Link key={k.judul} href={k.href} className="rounded-xl border p-4 hover:bg-muted">
            <div className="text-muted-foreground">{k.judul}</div>
            <div className="text-2xl font-semibold">{k.isi}</div>
          </Link>
        ))}
      </div>
    </>
  );
}

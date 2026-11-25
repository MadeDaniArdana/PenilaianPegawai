import { CalendarDays, CheckCircle2, ClipboardList, Users } from "lucide-react";
import Link from "next/link";
import { requireRole } from "@/lib/rbac";
import { jumlahPegawaiAktif } from "@/modules/pegawai/queries";
import { labelPeriodeAktif } from "@/modules/periode/queries";
import { jumlahMenunggu, pegawaiBelumMengisi } from "@/modules/validasi/queries";

export default async function Beranda() {
  const sesi = await requireRole("KEPEGAWAIAN");
  const kartu = [
    { judul: "Pegawai aktif", isi: await jumlahPegawaiAktif(), href: "/pegawai?status=AKTIF", Ikon: Users },
    { judul: "Validasi menunggu", isi: await jumlahMenunggu(), href: "/validasi", Ikon: CheckCircle2 },
    { judul: "Pegawai belum mengisi data", isi: await pegawaiBelumMengisi(), href: "/pegawai?status=AKTIF", Ikon: ClipboardList },
    { judul: "Periode aktif", isi: await labelPeriodeAktif(), href: "/konfigurasi/periode", Ikon: CalendarDays },
  ];
  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">Beranda</h1>
      <p className="mb-5 text-muted-foreground">Selamat datang, {sesi.nama}.</p>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {kartu.map(({ judul, isi, href, Ikon }) => (
          <Link key={judul} href={href} className="kartu flex items-center gap-4 p-5 transition hover:border-primary hover:shadow-md">
            <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-accent text-primary">
              <Ikon aria-hidden className="size-5" />
            </span>
            <span>
              <span className="block text-muted-foreground">{judul}</span>
              <span className="block text-2xl font-semibold">{isi}</span>
            </span>
          </Link>
        ))}
      </div>
    </>
  );
}

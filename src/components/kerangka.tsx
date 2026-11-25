import Link from "next/link";
import { Button } from "@/components/ui/button";
import type { Sesi } from "@/lib/rbac";
import { keluarAction } from "@/modules/akun/actions";
import { labelPeriodeAktif } from "@/modules/periode/queries";
import { jumlahMenunggu } from "@/modules/validasi/queries";
import { Lonceng } from "./lonceng";
import { Menu } from "./menu";

// Hanya halaman yang sudah ada yang ditampilkan; menu fase berikutnya ditambahkan saat dibangun.
const MENU = {
  KEPEGAWAIAN: [
    { href: "/beranda", label: "Beranda" },
    { href: "/pegawai", label: "Data Pegawai" },
    { href: "/validasi", label: "Validasi" },
    { href: "/data/pelatihan", label: "Data Pelatihan" },
    { href: "/data/pendidikan", label: "Pendidikan" },
    { href: "/data/prestasi", label: "Prestasi" },
    { href: "/data/organisasi", label: "Organisasi" },
    { href: "/kinerja", label: "Kinerja" },
    { href: "/penilaian", label: "Penilaian" },
    { href: "/talent-pool", label: "Talent Pool" },
    { href: "/laporan", label: "Laporan" },
    { href: "/konfigurasi/periode", label: "Periode" },
    { href: "/konfigurasi/penilaian", label: "Skor dan Bobot" },
    { href: "/konfigurasi/unit-kerja", label: "Unit Kerja" },
  ],
  PEGAWAI: [
    { href: "/saya", label: "Beranda" },
    { href: "/profil", label: "Profil Saya" },
    { href: "/rekam-jejak", label: "Rekam Jejak Saya" },
    { href: "/nilai-saya", label: "Nilai Saya" },
  ],
};

export async function Kerangka({ sesi, children }: { sesi: Sesi; children: React.ReactNode }) {
  const menunggu = sesi.peran === "KEPEGAWAIAN" ? await jumlahMenunggu() : 0;
  const menu = MENU[sesi.peran].map((m) =>
    m.href === "/validasi" && menunggu ? { ...m, label: `${m.label} (${menunggu})` } : m,
  );
  return (
    <div className="min-h-screen">
      <header className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b bg-primary px-4 py-2 text-primary-foreground">
        <span className="font-semibold">UTI · Penilaian Kinerja Pegawai</span>
        <span className="ml-auto">Periode: {await labelPeriodeAktif()}</span>
        <Lonceng />
        <details className="relative">
          <summary className="cursor-pointer py-2">{sesi.nama}</summary>
          <div className="absolute right-0 z-20 grid w-48 gap-1 rounded-lg border bg-popover p-2 text-popover-foreground shadow-md">
            <Button asChild variant="ghost" size="lg">
              <Link href="/ganti-sandi">Ganti kata sandi</Link>
            </Button>
            <form action={keluarAction} className="grid">
              <Button variant="ghost" size="lg">
                Keluar
              </Button>
            </form>
          </div>
        </details>
      </header>
      <div className="md:flex">
        <Menu item={menu} />
        <main className="min-w-0 flex-1 p-4 md:p-6">{children}</main>
      </div>
    </div>
  );
}

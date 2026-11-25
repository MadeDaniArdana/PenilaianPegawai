import { CalendarDays, ChevronDown, KeyRound, LogOut } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import type { Sesi } from "@/lib/rbac";
import { keluarAction } from "@/modules/akun/actions";
import { labelPeriodeAktif } from "@/modules/periode/queries";
import { jumlahMenunggu } from "@/modules/validasi/queries";
import { Lonceng } from "./lonceng";
import { Menu, type ItemMenu } from "./menu";

// Hanya halaman yang sudah ada yang ditampilkan. `grup` = judul kelompok di atas item itu.
const MENU: Record<Sesi["peran"], ItemMenu[]> = {
  KEPEGAWAIAN: [
    { href: "/beranda", label: "Beranda" },
    { href: "/pegawai", label: "Data Pegawai" },
    { href: "/validasi", label: "Validasi" },
    { href: "/data/pelatihan", label: "Data Pelatihan", grup: "Rekam jejak" },
    { href: "/data/pendidikan", label: "Pendidikan" },
    { href: "/data/prestasi", label: "Prestasi" },
    { href: "/data/organisasi", label: "Organisasi" },
    { href: "/kinerja", label: "Kinerja", grup: "Penilaian" },
    { href: "/penilaian", label: "Penilaian" },
    { href: "/talent-pool", label: "Talent Pool" },
    { href: "/laporan", label: "Laporan" },
    { href: "/konfigurasi/periode", label: "Periode", grup: "Konfigurasi" },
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
  const menu = MENU[sesi.peran].map((m) => (m.href === "/validasi" ? { ...m, jumlah: menunggu } : m));
  return (
    <div className="min-h-screen md:flex">
      <aside className="flex flex-col bg-sidebar text-sidebar-foreground md:sticky md:top-0 md:h-screen md:w-60 md:shrink-0">
        <div className="flex items-center gap-3 border-b border-white/10 px-4 py-3">
          <span aria-hidden className="grid size-9 place-items-center rounded-lg bg-white text-sm font-bold text-primary">
            UTI
          </span>
          <span className="leading-tight">
            <span className="block font-semibold text-white">Penilaian Kinerja</span>
            <span className="block text-xs">Pegawai UTI</span>
          </span>
        </div>
        <Menu item={menu} />
      </aside>

      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-30 flex flex-wrap items-center justify-end gap-x-4 gap-y-1 border-b bg-card px-4 py-2 md:px-6">
          <span className="mr-auto flex items-center gap-2 rounded-full bg-accent px-3 py-1 text-xs font-medium text-primary">
            <CalendarDays aria-hidden className="size-3.5" />
            Periode: {await labelPeriodeAktif()}
          </span>
          <Lonceng />
          <details className="relative">
            <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-lg px-1">
              <span aria-hidden className="grid size-8 place-items-center rounded-full bg-primary text-sm font-semibold text-primary-foreground">
                {sesi.nama.charAt(0).toUpperCase()}
              </span>
              <span className="max-w-40 truncate font-medium max-sm:sr-only">{sesi.nama}</span>
              <ChevronDown aria-hidden className="size-4 text-muted-foreground max-sm:hidden" />
            </summary>
            <div className="kartu absolute right-0 z-20 grid w-52 gap-1 p-2 shadow-lg">
              <Button asChild variant="ghost" size="lg" className="justify-start">
                <Link href="/ganti-sandi">
                  <KeyRound aria-hidden /> Ganti kata sandi
                </Link>
              </Button>
              <form action={keluarAction} className="grid">
                <Button variant="ghost" size="lg" className="justify-start">
                  <LogOut aria-hidden /> Keluar
                </Button>
              </form>
            </div>
          </details>
        </header>
        <main className="mx-auto w-full max-w-[96rem] p-4 md:p-6">{children}</main>
      </div>
    </div>
  );
}

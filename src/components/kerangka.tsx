import { CalendarDays, ChevronDown, KeyRound, LogOut, User } from "lucide-react";
import { cookies } from "next/headers";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import type { Sesi } from "@/lib/rbac";
import { keluarAction } from "@/modules/akun/actions";
import { labelPeriodeAktif } from "@/modules/periode/queries";
import { jumlahMenunggu } from "@/modules/validasi/queries";
import { Lonceng } from "./lonceng";
import type { ItemMenu } from "./menu";
import { Sidebar } from "./sidebar";

// Hanya halaman yang sudah ada yang ditampilkan. `grup` = judul kelompok di atas item itu.
const MENU: Record<Sesi["peran"], ItemMenu[]> = {
  KEPEGAWAIAN: [
    { href: "/beranda", label: "Beranda" },
    { href: "/pegawai", label: "Data Pegawai" },
    { href: "/validasi", label: "Validasi" },
    { href: "/rekam-jejak-pegawai", label: "Rekam Jejak Pegawai", grup: "Rekam jejak" },
    { href: "/data/pelatihan", label: "Data Pelatihan" },
    { href: "/data/pendidikan", label: "Pendidikan" },
    { href: "/data/prestasi", label: "Prestasi" },
    { href: "/data/organisasi", label: "Organisasi" },
    { href: "/kinerja", label: "Kinerja", grup: "Penilaian" },
    { href: "/penilaian", label: "Evaluasi" },
    { href: "/kompetensi", label: "Nilai Kompetensi" },
    { href: "/rekap", label: "Rekap Nilai" },
    { href: "/konfigurasi/periode", label: "Periode", grup: "Konfigurasi" },
    { href: "/konfigurasi/penilaian", label: "Skor dan Bobot" },
    { href: "/konfigurasi/unit-kerja", label: "Unit Kerja" },
    { href: "/konfigurasi/tanda-tangan", label: "Tanda Tangan" },
  ],
  PEGAWAI: [
    { href: "/saya", label: "Beranda" },
    // Satu halaman, jenisnya dipilih lewat ?tab= (tautan notifikasi memakai alamat yang sama).
    { href: "/rekam-jejak?tab=pendidikan", label: "Pendidikan", grup: "Rekam jejak" },
    { href: "/rekam-jejak?tab=pelatihan", label: "Pelatihan dan Sertifikasi" },
    { href: "/rekam-jejak?tab=prestasi", label: "Prestasi" },
    { href: "/rekam-jejak?tab=organisasi", label: "Organisasi" },
    { href: "/nilai-saya", label: "Nilai Saya", grup: "Penilaian" },
  ],
};

export async function Kerangka({ sesi, children }: { sesi: Sesi; children: React.ReactNode }) {
  const menunggu = sesi.peran === "KEPEGAWAIAN" ? await jumlahMenunggu() : 0;
  const menu = MENU[sesi.peran].map((m) => (m.href === "/validasi" ? { ...m, jumlah: menunggu } : m));
  const kue = await cookies();
  const awalKecil = kue.get("menu_kecil")?.value === "1";
  const awalTutup = kue.get("menu_tutup")?.value.split("|").filter(Boolean) ?? [];
  return (
    <div className="flex min-h-screen">
      <Sidebar item={menu} awalKecil={awalKecil} awalTutup={awalTutup} />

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
              {sesi.peran === "PEGAWAI" && (
                <Button asChild variant="ghost" size="lg" className="justify-start">
                  {/* <a>, bukan <Link>: muat penuh supaya menu ini tertutup lagi. */}
                  <a href="/profil">
                    <User aria-hidden /> Profil Saya
                  </a>
                </Button>
              )}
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

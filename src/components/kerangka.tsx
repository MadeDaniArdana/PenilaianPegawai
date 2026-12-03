import { CalendarDays, ChevronDown, KeyRound, LayoutGrid, LogOut, User } from "lucide-react";
import { cookies } from "next/headers";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { aiAktif } from "@/lib/ai";
import type { Sesi } from "@/lib/rbac";
import { keluarAction } from "@/modules/akun/actions";
import { labelPeriodeAktif } from "@/modules/periode/queries";
import { jumlahMenungguSatpam } from "@/modules/satpam/queries";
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
    { href: "/kedisiplinan", label: "Kedisiplinan" },
    { href: "/penilaian", label: "Evaluasi" },
    { href: "/kompetensi", label: "Nilai Kompetensi" },
    { href: "/rekap", label: "Rekap Nilai" },
    { href: "/konfigurasi/periode", label: "Periode", grup: "Konfigurasi" },
    { href: "/konfigurasi/penilaian", label: "Skor dan Bobot" },
    { href: "/konfigurasi/unit-kerja", label: "Unit Kerja" },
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
  SATPAM: [
    { href: "/satpam-saya/beranda", label: "Beranda" },
    { href: "/satpam-saya/pendidikan", label: "Pendidikan", grup: "Rekam jejak" },
    { href: "/satpam-saya/kompetensi", label: "Kompetensi" },
    { href: "/satpam-saya/nilai", label: "Nilai Saya", grup: "Penilaian" },
  ],
};

// Dashboard Satpam: hanya untuk akun Kepegawaian yang memilihnya di halaman /pilih.
const MENU_SATPAM: ItemMenu[] = [
  { href: "/satpam/beranda", label: "Beranda" },
  { href: "/satpam/data", label: "Data Satpam" },
  { href: "/satpam/validasi", label: "Validasi" },
  { href: "/satpam/rekam-jejak", label: "Rekam Jejak Satpam", grup: "Rekam jejak" },
  { href: "/satpam/pendidikan", label: "Pendidikan" },
  { href: "/satpam/kinerja", label: "Kinerja", grup: "Penilaian" },
  { href: "/satpam/kedisiplinan", label: "Kedisiplinan" },
  { href: "/satpam/tes-fisik", label: "Tes Fisik" },
  { href: "/satpam/kompetensi", label: "Nilai Kompetensi" },
  { href: "/satpam/rekap", label: "Rekap Nilai" },
  { href: "/satpam/evaluasi", label: "Evaluasi" },
  { href: "/satpam/konfigurasi/penilaian", label: "Skor dan Bobot", grup: "Konfigurasi" },
  { href: "/satpam/konfigurasi/unit-kerja", label: "Unit Kerja" },
];

export async function Kerangka({ sesi, dashboard = "pegawai", children }: { sesi: Sesi; dashboard?: "pegawai" | "satpam"; children: React.ReactNode }) {
  const satpam = dashboard === "satpam";
  const menunggu = sesi.peran !== "KEPEGAWAIAN" ? 0 : satpam ? await jumlahMenungguSatpam() : await jumlahMenunggu();
  const adaAI = sesi.peran === "KEPEGAWAIAN" && aiAktif();
  // Menu Tanya AI tepat di bawah Validasi.
  const menu = (satpam ? MENU_SATPAM : MENU[sesi.peran]).flatMap((m) =>
    m.href.endsWith("/validasi") ? [{ ...m, jumlah: menunggu }, ...(adaAI ? [{ href: satpam ? "/satpam/asisten" : "/asisten", label: "Tanya AI" }] : [])] : [m],
  );
  const kue = await cookies();
  const awalKecil = kue.get("menu_kecil")?.value === "1";
  const awalTutup = kue.get("menu_tutup")?.value.split("|").filter(Boolean) ?? [];
  return (
    <div className="flex min-h-screen">
      <Sidebar item={menu} awalKecil={awalKecil} awalTutup={awalTutup} subjudul={satpam || sesi.peran === "SATPAM" ? "Satpam UTI" : "Pegawai UTI"} />

      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-30 flex flex-wrap items-center justify-end gap-x-4 gap-y-1 border-b bg-card px-4 py-2 md:px-6">
          <span className="mr-auto flex items-center gap-2 rounded-full bg-accent px-3 py-1 text-xs font-medium text-primary">
            <CalendarDays aria-hidden className="size-3.5" />
            Periode: {await labelPeriodeAktif()}
          </span>
          <Lonceng />
          {sesi.peran === "KEPEGAWAIAN" && (
            <nav aria-label="Pilih dashboard" className="flex rounded-lg border bg-background p-0.5 text-sm font-medium">
              {[
                ["/beranda", "Pegawai", !satpam],
                ["/satpam/beranda", "Satpam", satpam],
              ].map(([href, label, aktif]) => (
                <Link
                  key={href as string}
                  href={href as string}
                  aria-current={aktif ? "page" : undefined}
                  className={`flex min-h-9 items-center gap-1.5 rounded-md px-3 ${aktif ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-accent"}`}
                >
                  <LayoutGrid aria-hidden className="size-3.5 max-sm:hidden" /> {label as string}
                </Link>
              ))}
            </nav>
          )}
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

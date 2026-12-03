"use client";

import {
  Award, BookOpen, Building2, CalendarCheck, CalendarDays, CheckCircle2, ChevronDown, ClipboardList, FileText, Gauge,
  GraduationCap, Home, SlidersHorizontal, Sparkles, Trophy, Users,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useState } from "react";
import { simpanKue } from "./kue";

// Ikon di sini karena komponen fungsi tidak bisa dikirim dari server ke client.
const IKON: Record<string, typeof Home> = {
  "/beranda": Home,
  "/saya": Home,
  "/pegawai": Users,
  "/validasi": CheckCircle2,
  "/data/pelatihan": BookOpen,
  "/data/pendidikan": GraduationCap,
  "/data/prestasi": Trophy,
  "/data/organisasi": Building2,
  "/rekam-jejak?tab=pendidikan": GraduationCap,
  "/rekam-jejak?tab=pelatihan": BookOpen,
  "/rekam-jejak?tab=prestasi": Trophy,
  "/rekam-jejak?tab=organisasi": Building2,
  "/rekam-jejak-pegawai": ClipboardList,
  "/kinerja": Gauge,
  "/kedisiplinan": CalendarCheck,
  "/satpam/kinerja": Gauge,
  "/satpam/kedisiplinan": CalendarCheck,
  "/satpam/konfigurasi/penilaian": SlidersHorizontal,
  "/satpam/konfigurasi/unit-kerja": Building2,
  "/penilaian": Award,
  "/nilai-saya": Award,
  "/kompetensi": Sparkles,
  "/rekap": FileText,
  "/konfigurasi/periode": CalendarDays,
  "/konfigurasi/penilaian": SlidersHorizontal,
  "/konfigurasi/unit-kerja": Building2,
  "/satpam/beranda": Home,
  "/satpam/data": Users,
  "/satpam/pendidikan": GraduationCap,
  "/satpam/tes-fisik": Gauge,
  "/satpam/kompetensi": Sparkles,
  "/satpam/rekam-jejak": ClipboardList,
  "/satpam/rekap": FileText,
  "/satpam/evaluasi": Award,
  "/satpam/validasi": CheckCircle2,
  "/asisten": Sparkles,
  "/satpam/asisten": Sparkles,
  "/satpam-saya/beranda": Home,
  "/satpam-saya/pendidikan": GraduationCap,
  "/satpam-saya/kompetensi": Sparkles,
  "/satpam-saya/nilai": Award,
};

export type ItemMenu = { href: string; label: string; grup?: string; jumlah?: number };

type Grup = { nama?: string; isi: ItemMenu[] };

/** Item tanpa `grup` ikut kelompok sebelumnya; yang sebelum kelompok pertama selalu terlihat. */
function kelompokkan(item: ItemMenu[]) {
  const hasil: Grup[] = [];
  for (const m of item) {
    if (m.grup || !hasil.length) hasil.push({ nama: m.grup, isi: [] });
    hasil.at(-1)!.isi.push(m);
  }
  return hasil;
}

export function Menu({ item, awalTutup, pilih }: { item: ItemMenu[]; awalTutup: string[]; pilih: () => void }) {
  const path = usePathname();
  // Tanpa ?tab, halaman rekam jejak menampilkan pendidikan.
  const tab = useSearchParams().get("tab") ?? "pendidikan";
  const [tutup, setTutup] = useState(awalTutup);
  const aktif = (m: ItemMenu) => {
    const [alamat, query] = m.href.split("?tab=");
    return query ? path === alamat && tab === query : path === alamat || path.startsWith(`${alamat}/`);
  };

  function alihkan(nama: string) {
    const baru = tutup.includes(nama) ? tutup.filter((x) => x !== nama) : [...tutup, nama];
    setTutup(baru);
    simpanKue("menu_tutup", baru.join("|"));
  }

  return (
    <nav
      aria-label="Menu utama"
      className="flex min-h-0 flex-1 flex-col gap-1 overflow-x-hidden overflow-y-auto p-3 [scrollbar-width:none] ciut:px-2"
    >
      {kelompokkan(item).map(({ nama, isi }) => {
        const tertutup = !!nama && tutup.includes(nama);
        return (
          <div key={nama ?? ""} className="flex shrink-0 flex-col gap-1">
            {nama && (
              <>
                {/* Mode ikon: judul diganti garis pemisah dan semua item tetap terlihat. */}
                <span aria-hidden className="mx-2 my-1 hidden h-px bg-white/20 ciut:block" />
                <button
                  type="button"
                  aria-expanded={!tertutup}
                  onClick={() => alihkan(nama)}
                  className={`mt-2 flex min-h-9 cursor-pointer items-center justify-between rounded-lg px-3 text-[0.7rem] font-semibold tracking-wider uppercase outline-none hover:bg-white/10 focus-visible:ring-3 focus-visible:ring-white/60 ciut:hidden ${
                    // Kelompok tertutup yang memuat halaman sekarang ditandai agar posisi tidak hilang.
                    tertutup && isi.some(aktif) ? "bg-white/10 text-white" : "text-sidebar-foreground/70"
                  }`}
                >
                  {nama}
                  <ChevronDown aria-hidden className={`size-4 transition-transform ${tertutup ? "-rotate-90" : ""}`} />
                </button>
              </>
            )}
            <div className={tertutup ? "hidden flex-col gap-1 ciut:flex" : "flex flex-col gap-1"}>
              {isi.map((m) => {
                const Ikon = IKON[m.href] ?? Home;
                return (
                  <Link
                    key={m.href}
                    href={m.href}
                    onClick={pilih}
                    aria-current={aktif(m) ? "page" : undefined}
                    aria-label={m.jumlah ? `${m.label} (${m.jumlah})` : undefined}
                    title={m.label}
                    className={`relative flex min-h-11 shrink-0 items-center gap-3 rounded-lg px-3 outline-none focus-visible:ring-3 focus-visible:ring-white/60 md:min-h-9 ciut:justify-center ciut:px-0 ${
                      aktif(m) ? "bg-white font-semibold text-primary shadow-sm" : "text-sidebar-foreground hover:bg-white/10"
                    }`}
                  >
                    <Ikon aria-hidden className="size-4 shrink-0" />
                    <span className="ciut:sr-only">{m.label}</span>
                    {!!m.jumlah && (
                      <span aria-hidden className="ml-auto rounded-full bg-amber-400 px-2 text-xs font-bold text-slate-900 ciut:absolute ciut:top-0 ciut:right-0 ciut:px-1.5">
                        {m.jumlah}
                      </span>
                    )}
                  </Link>
                );
              })}
            </div>
          </div>
        );
      })}
    </nav>
  );
}

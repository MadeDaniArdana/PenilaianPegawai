"use client";

import {
  Award, BookOpen, Building2, CalendarDays, CheckCircle2, ClipboardList, FileText, Gauge,
  GraduationCap, Grid3x3, Home, SlidersHorizontal, Trophy, User, Users,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

// Ikon di sini karena komponen fungsi tidak bisa dikirim dari server ke client.
const IKON: Record<string, typeof Home> = {
  "/beranda": Home,
  "/saya": Home,
  "/pegawai": Users,
  "/profil": User,
  "/validasi": CheckCircle2,
  "/data/pelatihan": BookOpen,
  "/data/pendidikan": GraduationCap,
  "/data/prestasi": Trophy,
  "/data/organisasi": Building2,
  "/rekam-jejak": ClipboardList,
  "/kinerja": Gauge,
  "/penilaian": Award,
  "/nilai-saya": Award,
  "/talent-pool": Grid3x3,
  "/laporan": FileText,
  "/konfigurasi/periode": CalendarDays,
  "/konfigurasi/penilaian": SlidersHorizontal,
  "/konfigurasi/unit-kerja": Building2,
};

export type ItemMenu = { href: string; label: string; grup?: string; jumlah?: number };

export function Menu({ item }: { item: ItemMenu[] }) {
  const path = usePathname();
  return (
    <nav aria-label="Menu utama" className="flex gap-1 overflow-x-auto p-2 md:flex-1 md:flex-col md:overflow-y-auto md:p-3">
      {item.map((m) => {
        const aktif = path === m.href || path.startsWith(`${m.href}/`);
        const Ikon = IKON[m.href] ?? Home;
        return (
          <div key={m.href} className="contents">
            {m.grup && (
              <p className="hidden px-3 pt-3 pb-1 text-[0.7rem] font-semibold tracking-wider text-sidebar-foreground/60 uppercase md:block">
                {m.grup}
              </p>
            )}
            <Link
              href={m.href}
              aria-current={aktif ? "page" : undefined}
              aria-label={m.jumlah ? `${m.label} (${m.jumlah})` : undefined}
              className={`flex min-h-11 shrink-0 items-center gap-3 rounded-lg px-3 outline-none focus-visible:ring-3 focus-visible:ring-white/60 md:min-h-9 ${
                aktif ? "bg-white font-semibold text-primary shadow-sm" : "text-sidebar-foreground hover:bg-white/10"
              }`}
            >
              <Ikon aria-hidden className="size-4 shrink-0" />
              <span>{m.label}</span>
              {!!m.jumlah && (
                <span aria-hidden className="ml-auto rounded-full bg-amber-400 px-2 text-xs font-bold text-slate-900">
                  {m.jumlah}
                </span>
              )}
            </Link>
          </div>
        );
      })}
    </nav>
  );
}

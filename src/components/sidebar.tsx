"use client";

import { PanelLeftClose, PanelLeftOpen } from "lucide-react";
import Image from "next/image";
import { useState } from "react";
import { simpanKue } from "./kue";
import { Menu, type ItemMenu } from "./menu";

const layarKecil = () => window.matchMedia("(max-width: 767px)").matches;

/**
 * Selalu di kiri. Layar lebar: lebar/ciut sesuai pilihan (disimpan di cookie agar tidak berkedip saat dimuat).
 * Layar kecil: ciut secara bawaan; saat diperbesar menimpa isi halaman agar isi tidak terjepit.
 * Varian CSS `ciut:` ada di globals.css.
 */
export function Sidebar({ item, awalKecil, awalTutup, subjudul = "Pegawai UTI" }: { item: ItemMenu[]; awalKecil: boolean; awalTutup: string[]; subjudul?: string }) {
  const [kecil, setKecil] = useState(awalKecil);
  const [buka, setBuka] = useState(false);

  function alihkan() {
    if (layarKecil()) return setBuka(!buka);
    setKecil(!kecil);
    simpanKue("menu_kecil", kecil ? "0" : "1");
  }

  return (
    <div data-kecil={kecil} data-buka={buka} className="relative z-40 w-16 shrink-0 md:w-60 md:ciut:w-16">
      {buka && <div aria-hidden className="fixed inset-0 bg-black/40 md:hidden" onClick={() => setBuka(false)} />}
      <aside
        onKeyDown={(e) => e.key === "Escape" && setBuka(false)}
        className="sticky top-0 flex h-dvh w-60 flex-col bg-sidebar text-sidebar-foreground ciut:w-16"
      >
        <div className="flex items-center gap-3 border-b border-white/10 py-3 pr-2 pl-3 ciut:flex-col ciut:gap-1 ciut:px-0">
          <Image src="/logo-web.png" alt="" width={36} height={36} className="size-9 shrink-0 object-contain" />
          <span className="min-w-0 flex-1 leading-tight ciut:sr-only">
            <span className="block font-semibold text-white">Penilaian Kinerja</span>
            <span className="block text-xs">{subjudul}</span>
          </span>
          <button
            type="button"
            onClick={alihkan}
            className="grid size-10 shrink-0 cursor-pointer place-items-center rounded-lg outline-none hover:bg-white/10 focus-visible:ring-3 focus-visible:ring-white/60"
          >
            <PanelLeftClose aria-hidden className="size-5 ciut:hidden" />
            <PanelLeftOpen aria-hidden className="hidden size-5 ciut:block" />
            {/* Nama tombol mengikuti keadaan; yang disembunyikan CSS tidak ikut dibaca. */}
            <span className="sr-only ciut:hidden">Perkecil menu</span>
            <span className="sr-only hidden ciut:inline">Perbesar menu</span>
          </button>
        </div>
        <Menu item={item} awalTutup={awalTutup} pilih={() => setBuka(false)} />
      </aside>
    </div>
  );
}

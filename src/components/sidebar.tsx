"use client";

import { PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { useState } from "react";
import { Menu, type ItemMenu } from "./menu";

const layarKecil = () => window.matchMedia("(max-width: 767px)").matches;

/**
 * Selalu di kiri. Layar lebar: lebar/ciut sesuai pilihan (disimpan di cookie agar tidak berkedip saat dimuat).
 * Layar kecil: ciut secara bawaan; saat diperbesar menimpa isi halaman agar isi tidak terjepit.
 * Varian CSS `ciut:` ada di globals.css.
 */
export function Sidebar({ item, awalKecil }: { item: ItemMenu[]; awalKecil: boolean }) {
  const [kecil, setKecil] = useState(awalKecil);
  const [buka, setBuka] = useState(false);

  function alihkan() {
    if (layarKecil()) return setBuka(!buka);
    setKecil(!kecil);
    document.cookie = `menu_kecil=${kecil ? 0 : 1}; path=/; max-age=31536000; samesite=lax`;
  }

  return (
    <div data-kecil={kecil} data-buka={buka} className="relative z-40 w-16 shrink-0 md:w-60 md:ciut:w-16">
      {buka && <div aria-hidden className="fixed inset-0 bg-black/40 md:hidden" onClick={() => setBuka(false)} />}
      <aside
        onKeyDown={(e) => e.key === "Escape" && setBuka(false)}
        className="sticky top-0 flex h-dvh w-60 flex-col bg-sidebar text-sidebar-foreground ciut:w-16"
      >
        <div className="flex items-center gap-3 border-b border-white/10 px-4 py-3 ciut:justify-center ciut:px-0">
          <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-lg bg-white text-sm font-bold text-primary">
            UTI
          </span>
          <span className="leading-tight ciut:sr-only">
            <span className="block font-semibold text-white">Penilaian Kinerja</span>
            <span className="block text-xs">Pegawai UTI</span>
          </span>
        </div>
        <Menu item={item} pilih={() => setBuka(false)} />
        <button
          type="button"
          onClick={alihkan}
          className="flex min-h-12 cursor-pointer items-center gap-3 border-t border-white/10 px-6 outline-none hover:bg-white/10 focus-visible:ring-3 focus-visible:ring-white/60 focus-visible:ring-inset ciut:justify-center ciut:px-0"
        >
          <PanelLeftClose aria-hidden className="size-5 shrink-0 ciut:hidden" />
          <PanelLeftOpen aria-hidden className="hidden size-5 shrink-0 ciut:block" />
          <span className="ciut:hidden">Perkecil menu</span>
          <span className="sr-only hidden ciut:inline">Perbesar menu</span>
        </button>
      </aside>
    </div>
  );
}

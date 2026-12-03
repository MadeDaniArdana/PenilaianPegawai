"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";

export const UKURAN_HALAMAN = [10, 25, 50, 100];

/** Pilihan jumlah data per halaman + tombol halaman. Dipakai tabel berhalaman di klien dan di server. */
export function KendaliHalaman({ total, hal, per, ubahHal, ubahPer }: { total: number; hal: number; per: number; ubahHal: (h: number) => void; ubahPer: (p: number) => void }) {
  const jumlah = Math.max(1, Math.ceil(total / per));
  const awal = total === 0 ? 0 : (hal - 1) * per + 1;
  const akhir = Math.min(total, hal * per);
  return (
    <nav aria-label="Paginasi" className="flex flex-wrap items-center justify-between gap-3 border-t px-3 py-2 text-sm">
      <label className="flex items-center gap-2">
        Tampilkan
        <select
          value={per}
          onChange={(e) => ubahPer(Number(e.target.value))}
          className="h-9 rounded-lg border border-input bg-background px-2 outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          {UKURAN_HALAMAN.map((u) => (
            <option key={u} value={u}>
              {u}
            </option>
          ))}
        </select>
        data
      </label>
      <span className="text-muted-foreground">
        {awal}-{akhir} dari {total}
      </span>
      <span className="flex items-center gap-2">
        <Button type="button" variant="outline" size="icon-lg" aria-label="Halaman sebelumnya" disabled={hal <= 1} onClick={() => ubahHal(hal - 1)}>
          <ChevronLeft aria-hidden />
        </Button>
        <span>
          Halaman {hal} dari {jumlah}
        </span>
        <Button type="button" variant="outline" size="icon-lg" aria-label="Halaman berikutnya" disabled={hal >= jumlah} onClick={() => ubahHal(hal + 1)}>
          <ChevronRight aria-hidden />
        </Button>
      </span>
    </nav>
  );
}

/**
 * Membungkus tabel (juga yang dirender server) dan menyembunyikan baris di luar halaman aktif lewat atribut `hidden`.
 * Cara ini sengaja dipakai agar satu komponen cukup untuk semua tabel; seluruh baris tetap ada di DOM. Tabel yang
 * datanya ribuan baris memakai paginasi server (lihat KendaliHalamanUrl).
 */
export function Paginasi({ children }: { children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [per, setPer] = useState(10);
  const [hal, setHal] = useState(1);
  const [total, setTotal] = useState(0);

  const terapkan = useCallback(() => {
    const tbody = ref.current?.querySelector("tbody");
    if (!tbody) return;
    const baris = [...tbody.children].filter((el): el is HTMLTableRowElement => el instanceof HTMLTableRowElement);
    // Satu baris tunggal selebar tabel = pesan "belum ada data", bukan data.
    const kosong = baris.length === 1 && baris[0].cells.length === 1 && baris[0].cells[0].colSpan > 1;
    const n = kosong ? 0 : baris.length;
    const halaman = Math.min(hal, Math.max(1, Math.ceil(n / per)));
    const awal = (halaman - 1) * per;
    baris.forEach((tr, i) => {
      const sembunyi = n > 0 && (i < awal || i >= awal + per);
      if (tr.hidden !== sembunyi) tr.hidden = sembunyi;
    });
    setTotal(n);
    if (halaman !== hal) setHal(halaman);
  }, [hal, per]);

  useEffect(() => {
    terapkan();
    const tbody = ref.current?.querySelector("tbody");
    if (!tbody) return;
    const pengamat = new MutationObserver(terapkan);
    pengamat.observe(tbody, { childList: true });
    return () => pengamat.disconnect();
  }, [terapkan, children]);

  return (
    <div ref={ref}>
      {children}
      {total > UKURAN_HALAMAN[0] && (
        <KendaliHalaman
          total={total}
          hal={hal}
          per={per}
          ubahHal={setHal}
          ubahPer={(p) => {
            setPer(p);
            setHal(1);
          }}
        />
      )}
    </div>
  );
}

/** Paginasi server: halaman dan jumlah per halaman disimpan di URL bersama filter (`query` = filter tanpa hal/per). */
export function KendaliHalamanUrl({ basis, query, total, hal, per }: { basis: string; query: string; total: number; hal: number; per: number }) {
  const router = useRouter();
  const ke = (h: number, p: number) => {
    const q = new URLSearchParams(query);
    q.set("hal", String(h));
    q.set("per", String(p));
    router.push(`${basis}?${q}`, { scroll: false });
  };
  return (
    <div className="kartu mt-3">
      <KendaliHalaman total={total} hal={hal} per={per} ubahHal={(h) => ke(h, per)} ubahPer={(p) => ke(1, p)} />
    </div>
  );
}

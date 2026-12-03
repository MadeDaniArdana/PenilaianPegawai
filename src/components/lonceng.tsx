"use client";

import { Bell } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { formatTanggal, hariIni } from "@/lib/tanggal";
import { tandaiDibacaAction } from "@/modules/notifikasi/actions";

type Data = {
  belum: number;
  daftar: { id: string; judul: string; tautan: string | null; dibaca: boolean; createdAt: string }[];
};

export function Lonceng() {
  const [data, setData] = useState<Data>({ belum: 0, daftar: [] });
  const details = useRef<HTMLDetailsElement>(null);
  const router = useRouter();
  const path = usePathname();

  const muat = useCallback(async () => {
    const res = await fetch("/api/notifikasi", { cache: "no-store" }).catch(() => null);
    // Sesi habis -> diarahkan ke /login; abaikan saja di sini.
    if (res?.ok && !res.redirected) setData(await res.json());
  }, []);

  useEffect(() => {
    const awal = setTimeout(muat, 0);
    const tiap = setInterval(muat, 30_000);
    // Kembali ke tab ini: segarkan segera, agar notifikasi yang sudah selesai langsung hilang.
    window.addEventListener("focus", muat);
    return () => {
      clearTimeout(awal);
      clearInterval(tiap);
      window.removeEventListener("focus", muat);
    };
  }, [muat, path]);

  async function buka(id?: string, tautan?: string | null) {
    await tandaiDibacaAction(id);
    details.current?.removeAttribute("open");
    if (tautan) router.push(tautan);
    await muat();
  }

  return (
    <details ref={details} className="relative">
      <summary
        className="flex min-h-11 cursor-pointer list-none items-center gap-1"
        aria-label={`Notifikasi, ${data.belum} belum dibaca`}
      >
        <Bell aria-hidden className="size-5" />
        {data.belum > 0 && (
          <span data-testid="jumlah-notifikasi" className="rounded-full bg-red-600 px-1.5 text-xs font-bold text-white">
            {data.belum}
          </span>
        )}
      </summary>
      <div className="absolute right-0 z-20 max-h-96 w-72 overflow-y-auto rounded-lg border bg-popover p-1 text-popover-foreground shadow-md">
        {data.daftar.map((n) => (
          <button
            key={n.id}
            type="button"
            onClick={() => buka(n.id, n.tautan)}
            className={`block w-full rounded-md p-2 text-left hover:bg-muted ${n.dibaca ? "text-muted-foreground" : "font-semibold"}`}
          >
            {n.judul}
            <span className="block text-xs font-normal text-muted-foreground">
              {formatTanggal(hariIni(new Date(n.createdAt)))}
              {n.dibaca ? "" : " · baru"}
            </span>
          </button>
        ))}
        {data.daftar.length === 0 && <p className="p-2">Belum ada notifikasi.</p>}
        {data.belum > 0 && (
          <button type="button" onClick={() => buka()} className="w-full rounded-md p-2 underline hover:bg-muted">
            Tandai semua dibaca
          </button>
        )}
      </div>
    </details>
  );
}

import { angka } from "@/modules/penilaian/label";

/** Batang tunggal: panjang = nilai/maks, angkanya selalu tertulis di samping. */
export function Batang({ nilai, maks = 100, teks }: { nilai: number; maks?: number; teks?: string }) {
  const persen = maks > 0 ? Math.min(100, (nilai / maks) * 100) : 0;
  return (
    <span className="flex items-center gap-2">
      <span aria-hidden className="h-2 min-w-16 flex-1 overflow-hidden rounded-r-sm bg-muted">
        <span className="block h-full rounded-r-sm bg-primary" style={{ width: `${persen}%` }} />
      </span>
      <span className="w-12 shrink-0 text-right tabular-nums">{teks ?? angka(nilai)}</span>
    </span>
  );
}

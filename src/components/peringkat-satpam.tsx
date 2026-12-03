import { Batang } from "@/components/batang";
import type { BarisNilaiSatpam } from "@/modules/satpam/queries";
import { LABEL_JABATAN, LABEL_TIM } from "@/modules/satpam/skor";

/** Kartu daftar peringkat satpam: `awal` = peringkat baris pertama, `langkah` -1 untuk daftar terbawah. */
export function DaftarPeringkatSatpam({
  judul,
  ikon,
  rows,
  awal,
  langkah,
}: {
  judul: string;
  ikon: React.ReactNode;
  rows: BarisNilaiSatpam[];
  awal: number;
  langkah: 1 | -1;
}) {
  return (
    <section className="kartu p-5">
      <h2 className="mb-3 flex items-center gap-2 font-semibold">
        {ikon}
        {judul}
      </h2>
      {rows.length === 0 ? (
        <p className="text-muted-foreground">Belum ada nilai untuk ditampilkan.</p>
      ) : (
        <ol className="grid gap-3">
          {rows.map((r, i) => (
            <li key={r.satpamId} className="flex items-center gap-3">
              <span className="grid size-7 shrink-0 place-items-center rounded-full bg-accent text-xs font-semibold text-primary">{awal + i * langkah}</span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium">{r.nama}</span>
                <span className="block truncate text-xs text-muted-foreground">
                  {LABEL_TIM[r.tim].split(" (")[0]} · {LABEL_JABATAN[r.jabatan]}
                </span>
              </span>
              <span className="w-2/5">
                <Batang nilai={r.total} />
              </span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

import { CalendarDays, ClipboardList, ShieldCheck, TrendingDown, Trophy, Users } from "lucide-react";
import Link from "next/link";
import { Batang } from "@/components/batang";
import { PilihPeriode } from "@/components/pilih-periode";
import { DaftarPeringkatSatpam } from "@/components/peringkat-satpam";
import { requireRole } from "@/lib/rbac";
import { teratasTerbawah } from "@/modules/penilaian/peringkat";
import { pilihPeriode } from "@/modules/penilaian/queries";
import { nilaiSatpamPeriode } from "@/modules/satpam/queries";
import { LABEL_TIM } from "@/modules/satpam/skor";

const rata = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);

export default async function BerandaSatpam({ searchParams }: { searchParams: Promise<{ periode?: string }> }) {
  const sesi = await requireRole("KEPEGAWAIAN");
  const { periode, nama, pilihan } = await pilihPeriode((await searchParams).periode);
  const rows = periode ? await nilaiSatpamPeriode(periode.id) : [];
  const dinilai = rows.filter((r) => r.adaKinerja);
  // Peringkat menurut total nilai; seri menurut nama. Hanya satpam yang sudah punya nilai pada periode itu.
  const urutan = [...dinilai].sort((a, b) => b.total - a.total || a.nama.localeCompare(b.nama, "id"));
  const { teratas, terbawah } = teratasTerbawah(urutan, 10);
  const perTim = Object.entries(LABEL_TIM).map(([tim, label]) => {
    const anggota = rows.filter((r) => r.tim === tim);
    const nilai = anggota.filter((r) => r.adaKinerja);
    return { tim, label, jumlah: anggota.length, dinilai: nilai.length, rata: rata(nilai.map((r) => r.total)) };
  });

  const kartu = [
    { judul: "Satpam aktif", isi: rows.length, href: "/satpam/data", Ikon: Users },
    { judul: "Sudah dinilai", isi: `${dinilai.length} dari ${rows.length}`, href: "/satpam/kompetensi", Ikon: ClipboardList },
    { judul: "Rata-rata total nilai", isi: dinilai.length ? rata(dinilai.map((r) => r.total)).toLocaleString("id-ID", { maximumFractionDigits: 2 }) : "-", href: "/satpam/rekap", Ikon: ShieldCheck },
    { judul: "Periode", isi: periode ? nama.replace(" (aktif)", "") : "Belum ada", href: "/satpam/kompetensi", Ikon: CalendarDays },
  ];

  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">Beranda Satpam</h1>
      <p className="mb-5 text-muted-foreground">Selamat datang, {sesi.nama}.</p>
      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {kartu.map(({ judul, isi, href, Ikon }) => (
          <Link key={judul} href={href} className="kartu flex items-center gap-4 p-5 transition hover:border-primary hover:shadow-md">
            <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-accent text-primary">
              <Ikon aria-hidden className="size-5" />
            </span>
            <span>
              <span className="block text-muted-foreground">{judul}</span>
              <span className="block text-2xl font-semibold">{isi}</span>
            </span>
          </Link>
        ))}
      </div>

      {periode && <PilihPeriode action="/satpam/beranda" pilihan={pilihan} nilai={periode.id} />}
      <p className="mb-3 text-muted-foreground">
        Peringkat menurut total nilai: {urutan.length} dari {rows.length} satpam diperingkat.
      </p>
      <div className="mb-4 grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
        <DaftarPeringkatSatpam judul={`${teratas.length} Teratas`} ikon={<Trophy aria-hidden className="size-5 text-amber-500" />} rows={teratas} awal={1} langkah={1} />
        <DaftarPeringkatSatpam judul={`${terbawah.length} Terbawah`} ikon={<TrendingDown aria-hidden className="size-5 text-muted-foreground" />} rows={terbawah} awal={urutan.length} langkah={-1} />
      </div>

      <section className="kartu p-5">
        <h2 className="mb-3 font-semibold">Rata-rata total nilai per tim{periode ? ` (${nama.replace(" (aktif)", "")})` : ""}</h2>
        <ul className="grid gap-3">
          {perTim.map((t) => (
            <li key={t.tim} className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] items-center gap-2 sm:grid-cols-[22rem_minmax(0,1fr)]">
              <span className="truncate">
                {t.label} <span className="text-muted-foreground">({t.dinilai}/{t.jumlah} dinilai)</span>
              </span>
              <Batang nilai={t.rata} />
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}

import { CalendarDays, CheckCircle2, ClipboardList, TrendingDown, Trophy, Users } from "lucide-react";
import Link from "next/link";
import { Batang } from "@/components/batang";
import { selectClass } from "@/components/field";
import { PilihPeriode } from "@/components/pilih-periode";
import { requireRole } from "@/lib/rbac";
import { jumlahPegawaiAktif } from "@/modules/pegawai/queries";
import { LABEL_PREDIKAT } from "@/modules/penilaian/label";
import { bacaUrut, nilaiUrut, peringkat, teratasTerbawah, URUTAN, type Urut } from "@/modules/penilaian/peringkat";
import { nilaiPeriode, periodeBerdata, pilihPeriode, type BarisNilai } from "@/modules/penilaian/queries";
import { labelPeriodeAktif } from "@/modules/periode/queries";
import { jumlahMenunggu, pegawaiBelumMengisi } from "@/modules/validasi/queries";

function Kartu({ judul, ikon, children }: { judul: string; ikon?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="kartu p-5">
      <h2 className="mb-3 flex items-center gap-2 font-semibold">
        {ikon}
        {judul}
      </h2>
      {children}
    </section>
  );
}

/** `awal` = peringkat baris pertama; `langkah` -1 untuk daftar terbawah. */
function Daftar({ rows, urut, awal, langkah }: { rows: BarisNilai[]; urut: Urut; awal: number; langkah: 1 | -1 }) {
  if (!rows.length) return <p className="text-muted-foreground">Belum ada nilai untuk ditampilkan.</p>;
  return (
    <ol className="grid grid-cols-1 gap-3">
      {rows.map((r, i) => (
        <li key={r.pegawaiId} className="flex items-center gap-3">
          <span className="grid size-7 shrink-0 place-items-center rounded-full bg-accent text-xs font-semibold text-primary">
            {awal + i * langkah}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate font-medium">{r.nama}</span>
            <span className="block truncate text-xs text-muted-foreground">{r.unitKerja}</span>
          </span>
          <span className="w-2/5">
            <Batang nilai={nilaiUrut(r, urut)} />
          </span>
        </li>
      ))}
    </ol>
  );
}

const rata = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);

const KOMPONEN = [
  ["Pendidikan", "nilaiPendidikan"],
  ["Pelatihan", "nilaiPelatihan"],
  ["Sertifikasi", "nilaiSertifikasi"],
  ["Prestasi", "nilaiPrestasi"],
  ["Organisasi", "nilaiOrganisasi"],
] as const;

export default async function Beranda({ searchParams }: { searchParams: Promise<{ periode?: string; urut?: string }> }) {
  const sesi = await requireRole("KEPEGAWAIAN");
  const params = await searchParams;
  const urut = bacaUrut(params.urut);
  const { periode, pilihan } = await pilihPeriode(params.periode ?? (await periodeBerdata()));
  const semua = periode ? await nilaiPeriode(periode) : [];
  const urutan = peringkat(semua, urut);
  const { teratas, terbawah } = teratasTerbawah(urutan);
  const dinilai = semua.filter((r) => r.adaKinerja);
  const unit = [...new Set(semua.map((r) => r.unitKerja))]
    .map((nama) => {
      const anggota = semua.filter((r) => r.unitKerja === nama);
      return { nama, jumlah: anggota.length, nilai: rata(anggota.map((r) => r.nilaiKompetensi)) };
    })
    .sort((a, b) => b.nilai - a.nilai);

  const kartu = [
    { judul: "Pegawai aktif", isi: await jumlahPegawaiAktif(), href: "/pegawai?status=AKTIF", Ikon: Users },
    { judul: "Validasi menunggu", isi: await jumlahMenunggu(), href: "/validasi", Ikon: CheckCircle2 },
    { judul: "Pegawai belum mengisi data", isi: await pegawaiBelumMengisi(), href: "/pegawai?status=AKTIF", Ikon: ClipboardList },
    { judul: "Periode aktif", isi: await labelPeriodeAktif(), href: "/konfigurasi/periode", Ikon: CalendarDays },
  ];

  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">Beranda</h1>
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

      {periode && (
        <>
          <PilihPeriode action="/beranda" pilihan={pilihan} nilai={periode.id}>
            <select name="urut" aria-label="Urutkan menurut" defaultValue={urut} className={`${selectClass} max-w-56`}>
              {Object.entries(URUTAN).map(([v, label]) => (
                <option key={v} value={v}>
                  {label}
                </option>
              ))}
            </select>
          </PilihPeriode>
          <p className="mb-3 text-muted-foreground">
            {URUTAN[urut]} {periode.ditutup ? "saat periode ditutup" : "(sementara)"}: {urutan.length} dari {semua.length}{" "}
            pegawai diperingkat.{" "}
            <Link className="text-primary underline" href={`/peringkat?periode=${periode.id}&urut=${urut}`}>
              Lihat semua peringkat
            </Link>
          </p>
          <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
            <Kartu judul="5 Teratas" ikon={<Trophy aria-hidden className="size-5 text-amber-500" />}>
              <Daftar rows={teratas} urut={urut} awal={1} langkah={1} />
            </Kartu>
            <Kartu judul="5 Terbawah" ikon={<TrendingDown aria-hidden className="size-5 text-muted-foreground" />}>
              <Daftar rows={terbawah} urut={urut} awal={urutan.length} langkah={-1} />
            </Kartu>
            <Kartu judul="Sebaran predikat">
              {dinilai.length ? (
                <ul className="grid grid-cols-1 gap-2">
                  {Object.entries(LABEL_PREDIKAT)
                    .reverse()
                    .map(([k, label]) => {
                      const n = dinilai.filter((r) => r.predikat === k).length;
                      return (
                        <li key={k} className="grid grid-cols-[7rem_1fr] items-center gap-2">
                          <span>{label}</span>
                          <Batang nilai={n} maks={dinilai.length} teks={String(n)} />
                        </li>
                      );
                    })}
                </ul>
              ) : (
                <p className="text-muted-foreground">Belum ada nilai kinerja pada periode ini.</p>
              )}
            </Kartu>
            <Kartu judul="Rata-rata komponen (semua pegawai)">
              <ul className="grid grid-cols-1 gap-2">
                {KOMPONEN.map(([label, k]) => (
                  <li key={k} className="grid grid-cols-[7rem_1fr] items-center gap-2">
                    <span>{label}</span>
                    <Batang nilai={rata(semua.map((r) => r[k]))} />
                  </li>
                ))}
              </ul>
            </Kartu>
            <div className="lg:col-span-2">
              <Kartu judul="Rata-rata nilai kompetensi per unit kerja">
                <ul className="grid grid-cols-1 gap-2">
                  {unit.filter((u) => u.nilai > 0).map((u) => (
                    <li key={u.nama} className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] sm:grid-cols-[14rem_minmax(0,1fr)] items-center gap-2">
                      <span className="truncate">
                        {u.nama} <span className="text-muted-foreground">({u.jumlah} pegawai)</span>
                      </span>
                      <Batang nilai={u.nilai} />
                    </li>
                  ))}
                </ul>
                {unit.some((u) => u.nilai === 0) && (
                  <p className="mt-3 text-muted-foreground">
                    {unit.filter((u) => u.nilai === 0).length} unit lain masih 0 karena belum ada data berstatus Diterima.
                  </p>
                )}
              </Kartu>
            </div>
          </div>
        </>
      )}
    </>
  );
}

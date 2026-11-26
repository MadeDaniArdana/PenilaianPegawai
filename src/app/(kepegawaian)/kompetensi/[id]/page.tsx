import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { PilihPeriode } from "@/components/pilih-periode";
import { db } from "@/lib/db";
import { jabatanLengkap } from "@/lib/jabatan";
import { requireRole } from "@/lib/rbac";
import { wajibDinilai } from "@/modules/penilaian/hitung";
import { angka } from "@/modules/penilaian/label";
import { itemPeriode, pilihPeriode } from "@/modules/penilaian/queries";
import { rincianKompetensi } from "@/modules/penilaian/rincian";

function Tabel({
  judul,
  baris,
  children,
}: {
  judul: string;
  baris: { label: string; skor: number; jumlah: number; poin?: number }[];
  children: React.ReactNode;
}) {
  const denganPoin = baris[0]?.poin !== undefined;
  return (
    <section className="kartu flex flex-col overflow-hidden">
      <h2 className="border-b px-4 py-3 font-semibold">{judul}</h2>
      <table className="w-full text-sm">
        <thead className="bg-sidebar text-xs text-white uppercase">
          <tr>
            <th className="px-4 py-2 text-left">Level</th>
            <th className="px-2 py-2 text-right">Skor</th>
            <th className="px-4 py-2 text-right">Jumlah</th>
            {denganPoin && <th className="px-4 py-2 text-right">Poin</th>}
          </tr>
        </thead>
        <tbody className="tabular-nums">
          {baris.map((b) => (
            <tr key={b.label} className={`border-t ${b.jumlah ? "font-medium" : "text-muted-foreground"}`}>
              <td className="px-4 py-1.5">{b.label}</td>
              <td className="px-2 py-1.5 text-right">{b.skor}</td>
              <td className="px-4 py-1.5 text-right">{b.jumlah || "-"}</td>
              {denganPoin && <td className="px-4 py-1.5 text-right">{b.poin || "-"}</td>}
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-auto border-t bg-accent px-4 py-3">{children}</p>
    </section>
  );
}

export default async function RincianKompetensi({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ periode?: string }>;
}) {
  await requireRole("KEPEGAWAIAN");
  const id = z.uuid().safeParse((await params).id);
  if (!id.success) notFound();
  const { periode, pilihan } = await pilihPeriode((await searchParams).periode);
  if (!periode) notFound();
  // Periode tertutup: hanya yang ikut dinilai (walau kini sudah resign), dengan jabatan saat itu.
  const hasil = periode.ditutup
    ? await db.hasilPenilaian.findUnique({ where: { pegawaiId_periodeId: { pegawaiId: id.data, periodeId: periode.id } } })
    : null;
  const pegawai = await db.pegawai.findFirst({
    where: periode.ditutup ? { id: hasil?.pegawaiId ?? "" } : { id: id.data, ...wajibDinilai(periode) },
    include: { unitKerja: true },
  });
  if (!pegawai) notFound();
  const { items, cfg, salinanLengkap } = await itemPeriode(periode, [pegawai.id]);
  const r = rincianKompetensi(items.get(pegawai.id)!, cfg);

  return (
    <>
      <Link href={`/kompetensi?periode=${periode.id}`} className="mb-2 inline-flex min-h-9 items-center gap-1 text-primary hover:underline">
        <ArrowLeft aria-hidden className="size-4" /> Nilai Kompetensi
      </Link>
      <h1 className="text-2xl font-semibold tracking-tight">{pegawai.nama}</h1>
      <p className="mb-3 text-muted-foreground">
        {jabatanLengkap(hasil?.jabatan ?? pegawai.jabatan, hasil?.unitKerja ?? pegawai.unitKerja.nama)}
      </p>
      <PilihPeriode action={`/kompetensi/${pegawai.id}`} pilihan={pilihan} nilai={periode.id} />
      {!salinanLengkap && (
        <p className="mb-3 rounded-lg bg-yellow-50 p-3 text-yellow-900">
          Periode ini ditutup sebelum rincian ikut disimpan. Rincian di bawah memakai data rekam jejak saat ini, jadi bisa
          berbeda dari nilai final di menu Evaluasi.
        </p>
      )}
      <p className="kartu mb-4 border-t-4 border-t-primary p-4">
        <span className="block text-muted-foreground">Nilai kompetensi</span>
        <span className="block text-3xl font-semibold">{angka(r.kompetensi)}</span>
        <span className="block text-xs text-muted-foreground">
          ({r.kelompok.map((k) => `${k.bobot}% × ${angka(k.nilai)}`).join(" + ")}) dibagi {cfg.bobot.kompetensi}%. Dikali{" "}
          {cfg.bobot.kompetensi}% = {angka((r.kompetensi * cfg.bobot.kompetensi) / 100)} yang masuk ke total.
        </span>
      </p>
      <div className="grid gap-4 lg:grid-cols-2 2xl:grid-cols-3">
        {r.kelompok.map((k) => (
          <Tabel key={k.nama} judul={k.nama} baris={k.baris}>
            <strong>{angka(k.nilai)} poin</strong> × {k.bobot}% = <strong>{angka((k.nilai * k.bobot) / 100)}</strong>
          </Tabel>
        ))}
        <Tabel judul="Pendidikan" baris={r.pendidikan.baris}>
          <strong>{angka(r.pendidikan.nilai)} poin</strong> × {r.pendidikan.bobot}% ={" "}
          <strong>{angka((r.pendidikan.nilai * r.pendidikan.bobot) / 100)}</strong> (di luar nilai kompetensi)
        </Tabel>
      </div>
    </>
  );
}

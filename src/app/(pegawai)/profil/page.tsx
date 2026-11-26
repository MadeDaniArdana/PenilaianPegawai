import { BadgeCheck, CalendarDays, IdCard, Mail } from "lucide-react";
import { notFound } from "next/navigation";
import { StatusPegawaiBadge } from "@/components/status-pegawai";
import { jabatanLengkap } from "@/lib/jabatan";
import { requirePegawai } from "@/lib/rbac";
import { formatTanggal } from "@/lib/tanggal";
import { profilPegawai } from "@/modules/pegawai/queries";

export default async function Profil() {
  const sesi = await requirePegawai();
  const p = await profilPegawai(sesi.pegawaiId);
  if (!p) notFound();

  const rincian = [
    { label: "NIK", isi: p.nik, Ikon: IdCard },
    { label: "NITK", isi: p.nitk ?? "-", Ikon: BadgeCheck },
    { label: "Email", isi: p.email ?? "-", Ikon: Mail },
    { label: "Mulai Kerja", isi: formatTanggal(p.mulaiKerja), Ikon: CalendarDays },
  ];

  return (
    <div className="max-w-3xl">
      <h1 className="mb-4 text-2xl font-semibold tracking-tight">Profil Saya</h1>
      <section className="kartu overflow-hidden">
        <div className="flex flex-wrap items-center gap-4 bg-primary p-5 text-primary-foreground sm:p-6">
          <span aria-hidden className="grid size-16 shrink-0 place-items-center rounded-full bg-white text-2xl font-bold text-primary">
            {p.nama.charAt(0).toUpperCase()}
          </span>
          <div className="mr-auto min-w-0">
            <h2 className="text-xl font-semibold break-words">{p.nama}</h2>
            <p className="text-primary-foreground/80">{jabatanLengkap(p.jabatan, p.unitKerja.nama)}</p>
          </div>
          <StatusPegawaiBadge status={p.status} />
        </div>
        <dl className="grid gap-3 p-4 sm:grid-cols-2 sm:p-6">
          {rincian.map(({ label, isi, Ikon }) => (
            <div key={label} className="flex items-center gap-3 rounded-lg border p-3">
              <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-accent text-primary">
                <Ikon aria-hidden className="size-5" />
              </span>
              <div className="min-w-0">
                <dt className="text-xs text-muted-foreground">{label}</dt>
                <dd className="font-medium break-words">{isi}</dd>
              </div>
            </div>
          ))}
        </dl>
      </section>
      <p className="mt-3 text-muted-foreground">Data identitas hanya dapat diubah Kepegawaian.</p>
    </div>
  );
}

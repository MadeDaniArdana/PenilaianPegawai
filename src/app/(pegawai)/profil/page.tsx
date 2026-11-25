import { notFound } from "next/navigation";
import { Kerangka } from "@/components/kerangka";
import { StatusPegawaiBadge } from "@/components/status-pegawai";
import { requirePegawai } from "@/lib/rbac";
import { formatTanggal } from "@/lib/tanggal";
import { profilPegawai } from "@/modules/pegawai/queries";

export default async function Profil() {
  const sesi = await requirePegawai();
  const p = await profilPegawai(sesi.pegawaiId);
  if (!p) notFound();

  const baris = [
    ["NIK", p.nik],
    ["NITK", p.nitk ?? "-"],
    ["Nama", p.nama],
    ["Jabatan", p.jabatan],
    ["Unit Kerja", p.unitKerja.nama],
    ["Mulai Kerja", formatTanggal(p.mulaiKerja)],
    ["Email", p.email],
  ];

  return (
    <Kerangka sesi={sesi}>
      <h1 className="mb-1 text-xl font-semibold">Profil Saya</h1>
      <p className="mb-4 text-muted-foreground">Data identitas hanya dapat diubah Kepegawaian.</p>
      <dl className="grid max-w-xl grid-cols-[8rem_1fr] gap-x-4 gap-y-2 rounded-xl border p-4">
        {baris.map(([label, isi]) => (
          <div key={label} className="contents">
            <dt className="text-muted-foreground">{label}</dt>
            <dd className="break-words">{isi}</dd>
          </div>
        ))}
        <dt className="text-muted-foreground">Status</dt>
        <dd>
          <StatusPegawaiBadge status={p.status} />
        </dd>
      </dl>
    </Kerangka>
  );
}

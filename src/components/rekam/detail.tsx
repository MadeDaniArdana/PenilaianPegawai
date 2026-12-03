import { Lock } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { BISA_DIPRATINJAU, formatUkuran } from "@/lib/batas-berkas";
import type { StatusValidasi } from "@/generated/prisma/enums";
import { LABEL_STATUS_VALIDASI, slotBukti, type DefJenis } from "@/modules/validasi/tipe";
import type { BarisRekam } from "@/modules/validasi/queries";

// Selalu teks + warna, tidak hanya warna.
const WARNA: Record<StatusValidasi, string> = {
  DRAF: "bg-gray-200 text-gray-900",
  MENUNGGU: "bg-yellow-100 text-yellow-900",
  DITERIMA: "bg-green-100 text-green-900",
  DITOLAK: "bg-red-100 text-red-900",
};

export function StatusValidasiBadge({ status }: { status: StatusValidasi }) {
  return (
    <Badge className={WARNA[status]}>
      {status === "DITERIMA" && <Lock aria-hidden />}
      {LABEL_STATUS_VALIDASI[status]}
    </Badge>
  );
}

export const tampil = (def: DefJenis, nama: string, nilai: string) =>
  def.isian.find((f) => f.name === nama)?.opsi?.[nilai] ?? (nilai || "-");

export function Bukti({ berkas, pratinjau }: { berkas: BarisRekam["berkas"]; pratinjau?: boolean }) {
  if (!berkas) return <span className="text-muted-foreground">Tidak ada</span>;
  const url = `/api/berkas/${berkas.id}`;
  const bisa = BISA_DIPRATINJAU.includes(berkas.mime);
  return (
    <div className="grid gap-2">
      <a className="underline" href={url}>
        Unduh {berkas.namaAsli} ({formatUkuran(berkas.ukuran)})
      </a>
      {pratinjau && bisa && berkas.mime === "application/pdf" && (
        <iframe title={`Pratinjau ${berkas.namaAsli}`} src={`${url}?lihat`} className="h-96 w-full rounded-lg border" />
      )}
      {pratinjau && bisa && berkas.mime.startsWith("image/") && (
        // eslint-disable-next-line @next/next/no-img-element -- berkas privat, tidak lewat optimizer gambar
        <img src={`${url}?lihat`} alt={`Pratinjau ${berkas.namaAsli}`} className="max-h-96 rounded-lg border object-contain" />
      )}
    </div>
  );
}

export function DetailRekam({ def, baris }: { def: DefJenis; baris: BarisRekam }) {
  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <strong>{baris.pegawai}</strong>
        <span className="text-muted-foreground">
          {baris.jabatan}
        </span>
        <StatusValidasiBadge status={baris.status} />
      </div>
      <dl className="grid grid-cols-[minmax(7rem,auto)_1fr] gap-x-4 gap-y-1">
        {def.isian.map((f) => (
          <div key={f.name} className="contents">
            <dt className="text-muted-foreground">{f.label}</dt>
            <dd className="break-words">{tampil(def, f.name, baris.nilai[f.name])}</dd>
          </div>
        ))}
      </dl>
      {baris.catatan && <p className="rounded-lg bg-red-50 p-2 text-red-900">Alasan ditolak: {baris.catatan}</p>}
      {slotBukti(def).map((s) => (
        <div key={s.field}>
          <div className="text-muted-foreground">{s.label}</div>
          <Bukti berkas={baris[s.field]} pratinjau />
        </div>
      ))}
    </div>
  );
}

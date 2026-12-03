"use client";

import { Eye, Pencil, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { Konfirmasi } from "@/components/konfirmasi";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { hapusRekamAction } from "@/modules/validasi/actions";
import { defJenis } from "@/modules/validasi/jenis";
import { slotBukti } from "@/modules/validasi/tipe";
import type { BarisRekam } from "@/modules/validasi/queries";
import { MenuAksi } from "@/components/menu-aksi";
import { DetailRekam, StatusValidasiBadge, tampil } from "./detail";
import { FormRekam, type Peserta } from "./form";

type Dialognya = { jenis: "tambah" } | { jenis: "lihat" | "edit" | "hapus"; baris: BarisRekam } | null;

type Props = {
  slug: string;
  rows: BarisRekam[];
  admin: boolean;
  peserta?: Peserta[];
  namaSendiri?: string;
  bukaTambah?: boolean;
};

export function DaftarRekam({ slug, rows, admin, peserta, namaSendiri, bukaTambah }: Props) {
  const def = defJenis(slug);
  const router = useRouter();
  const [dialog, setDialog] = useState<Dialognya>(bukaTambah ? { jenis: "tambah" } : null);
  const tutup = () => setDialog(null);

  return (
    <>
      <div className="mb-3 flex justify-end">
        <Button size="lg" onClick={() => setDialog({ jenis: "tambah" })}>
          + Tambah {def.label}
        </Button>
      </div>
      <div className="kartu overflow-hidden">
        <Table halaman={!admin}>
          <TableHeader>
            <TableRow>
              {admin && <TableHead className="sticky left-0 z-10">Peserta</TableHead>}
              {admin && <TableHead>Jabatan</TableHead>}
              <TableHead>Status</TableHead>
              {def.isian.map((f) => (
                <TableHead key={f.name}>{f.label}</TableHead>
              ))}
              <TableHead>Bukti</TableHead>
              <TableHead className="sticky right-0 max-md:static">Aksi</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((b) => (
              <TableRow key={b.id} className="h-11">
                {admin && <TableCell className="sticky left-0 bg-card font-medium">{b.pegawai}</TableCell>}
                {admin && <TableCell className="min-w-40 whitespace-normal">{b.jabatan}</TableCell>}
                <TableCell className="max-w-56 whitespace-normal">
                  <StatusValidasiBadge status={b.status} />
                  {b.status === "DITOLAK" && b.catatan && <p className="mt-1 text-xs text-red-900">{b.catatan}</p>}
                </TableCell>
                {def.isian.map((f) => (
                  <TableCell key={f.name} className="max-w-64 whitespace-normal">
                    {tampil(def, f.name, b.nilai[f.name])}
                  </TableCell>
                ))}
                <TableCell>
                  {slotBukti(def).map((s) => {
                    const f = b[s.field];
                    return f ? (
                      <a key={s.field} className="block underline" href={`/api/berkas/${f.id}`}>
                        {def.bukti ? s.label : "Unduh"}
                      </a>
                    ) : def.bukti ? (
                      <span key={s.field} className="block text-muted-foreground">{s.label}: -</span>
                    ) : (
                      "-"
                    );
                  })}
                </TableCell>
                <TableCell className="sticky right-0 border-l bg-card max-md:static">
                  <div className="flex items-center gap-1">
                    {!admin && b.status === "DITOLAK" && (
                      // Tetap berteks: ini aksi yang ditunggu dari pegawai
                      <Button size="lg" onClick={() => setDialog({ jenis: "edit", baris: b })}>
                        Perbaiki
                      </Button>
                    )}
                    <MenuAksi
                      label={`Aksi untuk ${b.pegawai}`}
                      item={[
                        { label: "Lihat", ikon: <Eye aria-hidden className="size-4" />, onPilih: () => setDialog({ jenis: "lihat", baris: b }) },
                        ...(admin || b.status !== "DITERIMA" ? [{ label: "Edit", ikon: <Pencil aria-hidden className="size-4" />, onPilih: () => setDialog({ jenis: "edit", baris: b }) }] : []),
                        ...(admin || b.status === "DRAF" ? [{ label: "Hapus", ikon: <Trash2 aria-hidden className="size-4" />, onPilih: () => setDialog({ jenis: "hapus", baris: b }), berbahaya: true, pemisah: true }] : []),
                      ]}
                    />
                    {!admin && b.status === "DITERIMA" && (
                      <span className="max-w-48 text-xs whitespace-normal text-muted-foreground">
                        Hubungi Kepegawaian untuk perubahan
                      </span>
                    )}
                  </div>
                </TableCell>
              </TableRow>
            ))}
            {rows.length === 0 && (
              <TableRow>
                <TableCell colSpan={def.isian.length + 5} className="py-8 text-center">
                  Belum ada data {def.label.toLowerCase()}. Gunakan tombol Tambah di atas.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      {(dialog?.jenis === "tambah" || dialog?.jenis === "edit") && (
        <FormRekam
          def={def}
          baris={dialog.jenis === "edit" ? dialog.baris : null}
          admin={admin}
          peserta={peserta}
          namaSendiri={namaSendiri}
          tutup={tutup}
        />
      )}

      {dialog?.jenis === "lihat" && (
        <Dialog open onOpenChange={(o) => !o && tutup()}>
          <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
            <DialogHeader>
              <DialogTitle>{def.judul(dialog.baris.nilai)}</DialogTitle>
              <DialogDescription>{def.label}</DialogDescription>
            </DialogHeader>
            <DetailRekam def={def} baris={dialog.baris} />
          </DialogContent>
        </Dialog>
      )}

      {dialog?.jenis === "hapus" && (
        <Konfirmasi
          judul="Hapus data?"
          pesan={`"${def.judul(dialog.baris.nilai)}" milik ${dialog.baris.pegawai} akan dihapus.${
            dialog.baris.status === "DITERIMA" ? " Data ini sudah Diverifikasi, jadi nilai pegawai ikut berubah." : ""
          }`}
          tombol="Hapus"
          berbahaya
          tutup={tutup}
          lanjut={async () => {
            const hasil = await hapusRekamAction(def.slug, dialog.baris.id);
            if (hasil.ok) toast.success("Data dihapus.");
            else toast.error(hasil.pesan);
            router.refresh();
          }}
        />
      )}
    </>
  );
}

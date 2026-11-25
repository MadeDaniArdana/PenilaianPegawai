"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { Konfirmasi } from "@/components/konfirmasi";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { hapusRekamAction } from "@/modules/validasi/actions";
import { defJenis } from "@/modules/validasi/jenis";
import type { BarisRekam } from "@/modules/validasi/queries";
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
      <div className="rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              {admin && <TableHead className="sticky left-0 z-10 bg-background">Peserta</TableHead>}
              {admin && <TableHead>Unit Kerja</TableHead>}
              {def.isian.map((f) => (
                <TableHead key={f.name}>{f.label}</TableHead>
              ))}
              <TableHead>Bukti</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Aksi</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((b) => (
              <TableRow key={b.id} className="h-11">
                {admin && <TableCell className="sticky left-0 bg-background font-medium">{b.pegawai}</TableCell>}
                {admin && <TableCell>{b.unit}</TableCell>}
                {def.isian.map((f) => (
                  <TableCell key={f.name} className="max-w-64 whitespace-normal">
                    {tampil(def, f.name, b.nilai[f.name])}
                  </TableCell>
                ))}
                <TableCell>
                  {b.berkas ? (
                    <a className="underline" href={`/api/berkas/${b.berkas.id}`}>
                      Unduh
                    </a>
                  ) : (
                    "-"
                  )}
                </TableCell>
                <TableCell className="max-w-72 whitespace-normal">
                  <StatusValidasiBadge status={b.status} />
                  {b.status === "DITOLAK" && b.catatan && <p className="mt-1 text-xs text-red-900">{b.catatan}</p>}
                </TableCell>
                <TableCell>
                  <div className="flex items-center gap-1">
                    <Button variant="ghost" size="lg" onClick={() => setDialog({ jenis: "lihat", baris: b })}>
                      Lihat
                    </Button>
                    {(admin || b.status !== "DITERIMA") && (
                      <Button variant="outline" size="lg" onClick={() => setDialog({ jenis: "edit", baris: b })}>
                        {!admin && b.status === "DITOLAK" ? "Perbaiki" : "Edit"}
                      </Button>
                    )}
                    {(admin || b.status === "DRAF") && (
                      <Button variant="destructive" size="lg" onClick={() => setDialog({ jenis: "hapus", baris: b })}>
                        Hapus
                      </Button>
                    )}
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
            dialog.baris.status === "DITERIMA" ? " Data ini sudah Diterima, jadi nilai pegawai ikut berubah." : ""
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

"use client";

import { Pencil, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { FormPendidikan, Unduh } from "@/app/(satpam)/satpam/pendidikan/tabel";
import { FormKompetensi } from "@/app/(satpam)/satpam/rekam-jejak/kelola";
import { Konfirmasi } from "@/components/konfirmasi";
import { LencanaStatus } from "@/components/lencana-status";
import { Button } from "@/components/ui/button";
import { MenuAksi } from "@/components/menu-aksi";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { JENJANG } from "@/lib/scoring/jenjang";
import { hapusKompetensiSayaAction, hapusPendidikanSayaAction } from "@/modules/satpam/actions";
import type { BarisKompetensiSaya, BarisPendidikanSaya } from "@/modules/satpam/queries";
import { LABEL_KOMPETENSI } from "@/modules/satpam/skor";

type Dialog<T> = { jenis: "tambah" } | { jenis: "edit" | "hapus"; row: T } | null;

/** Data yang sudah diterima terkunci; yang menunggu, ditolak, atau baru boleh diubah/dihapus. */
function Aksi({ terkunci, edit, hapus }: { terkunci: boolean; edit: () => void; hapus: () => void }) {
  if (terkunci) return <span className="text-xs text-muted-foreground">Terkunci</span>;
  return (
    <MenuAksi
      item={[
        { label: "Edit", ikon: <Pencil aria-hidden className="size-4" />, onPilih: edit },
        { label: "Hapus", ikon: <Trash2 aria-hidden className="size-4" />, onPilih: hapus, berbahaya: true, pemisah: true },
      ]}
    />
  );
}

export function TabelPendidikanSaya({ rows }: { rows: BarisPendidikanSaya[] }) {
  const router = useRouter();
  const [dialog, setDialog] = useState<Dialog<BarisPendidikanSaya>>(null);
  const tutup = () => setDialog(null);
  return (
    <>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <h1 className="mr-auto text-2xl font-semibold tracking-tight">Pendidikan Saya</h1>
        <Button size="lg" onClick={() => setDialog({ jenis: "tambah" })}>
          + Tambah
        </Button>
      </div>
      <p className="mb-2 text-muted-foreground">Data yang Anda kirim akan divalidasi Kepegawaian. Data yang sudah diterima terkunci.</p>
      <div className="kartu overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow>
              {["No", "Jenjang", "Jurusan", "Asal sekolah atau perguruan tinggi", "Tahun lulus", "Ijazah", "Transkrip", "Status", "Aksi"].map((h) => (
                <TableHead key={h}>{h}</TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((r, i) => (
              <TableRow key={r.id} className="h-11">
                <TableCell>{i + 1}</TableCell>
                <TableCell>{JENJANG[r.jenjang as keyof typeof JENJANG] ?? r.jenjang}</TableCell>
                <TableCell className="min-w-40 whitespace-normal">{r.jurusan}</TableCell>
                <TableCell className="min-w-48 whitespace-normal">{r.institusi}</TableCell>
                <TableCell>{r.tahunLulus}</TableCell>
                <TableCell>
                  <Unduh b={r.ijazah} />
                </TableCell>
                <TableCell>
                  <Unduh b={r.transkrip} />
                </TableCell>
                <TableCell>
                  <LencanaStatus status={r.status} catatan={r.catatan} />
                </TableCell>
                <TableCell>
                  <Aksi terkunci={r.status === "DITERIMA"} edit={() => setDialog({ jenis: "edit", row: r })} hapus={() => setDialog({ jenis: "hapus", row: r })} />
                </TableCell>
              </TableRow>
            ))}
            {rows.length === 0 && (
              <TableRow>
                <TableCell colSpan={9} className="py-8 text-center">
                  Belum ada data pendidikan. Klik + Tambah.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
      {dialog?.jenis === "tambah" && <FormPendidikan saya tutup={tutup} />}
      {dialog?.jenis === "edit" && <FormPendidikan saya row={dialog.row} tutup={tutup} />}
      {dialog?.jenis === "hapus" && (
        <Konfirmasi
          judul="Hapus data pendidikan?"
          pesan={`Pendidikan ${dialog.row.institusi} beserta ijazah dan transkripnya akan dihapus.`}
          tombol="Hapus"
          berbahaya
          tutup={tutup}
          lanjut={async () => {
            const hasil = await hapusPendidikanSayaAction(dialog.row.id);
            if (hasil.ok) toast.success("Data dihapus.");
            else toast.error(hasil.pesan);
            router.refresh();
          }}
        />
      )}
    </>
  );
}

export function TabelKompetensiSaya({ rows }: { rows: BarisKompetensiSaya[] }) {
  const router = useRouter();
  const [dialog, setDialog] = useState<Dialog<BarisKompetensiSaya>>(null);
  const tutup = () => setDialog(null);
  return (
    <>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <h1 className="mr-auto text-2xl font-semibold tracking-tight">Kompetensi Saya</h1>
        <Button size="lg" onClick={() => setDialog({ jenis: "tambah" })}>
          + Tambah
        </Button>
      </div>
      <p className="mb-2 text-muted-foreground">Bela Diri, Driver, Azan, dan Kelistrikan Anda input sendiri lalu divalidasi Kepegawaian. Tes Fisik diinput Kepegawaian.</p>
      <div className="kartu overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow>
              {["No", "Kompetensi", "Keterangan", "Bukti", "Status", "Aksi"].map((h) => (
                <TableHead key={h}>{h}</TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((r, i) => (
              <TableRow key={r.id} className="h-11">
                <TableCell>{i + 1}</TableCell>
                <TableCell>{LABEL_KOMPETENSI[r.jenis]}</TableCell>
                <TableCell className="min-w-56 whitespace-normal">{r.keterangan}</TableCell>
                <TableCell>
                  <Unduh b={r.bukti} />
                </TableCell>
                <TableCell>
                  <LencanaStatus status={r.status} catatan={r.catatan} />
                </TableCell>
                <TableCell>
                  {/* Tes Fisik dari Kepegawaian: hanya dibaca. */}
                  <Aksi
                    terkunci={r.status === "DITERIMA" || r.jenis === "TES_FISIK"}
                    edit={() => setDialog({ jenis: "edit", row: r })}
                    hapus={() => setDialog({ jenis: "hapus", row: r })}
                  />
                </TableCell>
              </TableRow>
            ))}
            {rows.length === 0 && (
              <TableRow>
                <TableCell colSpan={6} className="py-8 text-center">
                  Belum ada data kompetensi. Klik + Tambah.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
      {dialog?.jenis === "tambah" && <FormKompetensi saya tutup={tutup} />}
      {dialog?.jenis === "edit" && <FormKompetensi saya row={dialog.row} tutup={tutup} />}
      {dialog?.jenis === "hapus" && (
        <Konfirmasi
          judul="Hapus data kompetensi?"
          pesan={`${LABEL_KOMPETENSI[dialog.row.jenis]} ("${dialog.row.keterangan}") beserta buktinya akan dihapus.`}
          tombol="Hapus"
          berbahaya
          tutup={tutup}
          lanjut={async () => {
            const hasil = await hapusKompetensiSayaAction(dialog.row.id);
            if (hasil.ok) toast.success("Data dihapus.");
            else toast.error(hasil.pesan);
            router.refresh();
          }}
        />
      )}
    </>
  );
}

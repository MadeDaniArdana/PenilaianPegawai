"use client";

import { KeyRound, Pencil, Repeat, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { FormPanel, type Isian } from "@/components/form-panel";
import { MenuAksi } from "@/components/menu-aksi";
import { Konfirmasi } from "@/components/konfirmasi";
import { StatusPegawaiBadge } from "@/components/status-pegawai";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { Hasil } from "@/lib/hasil";
import { LABEL_STATUS, STATUS } from "@/modules/pegawai/schema";
import { hapusSatpamAction, resetAkunSatpamAction, tambahSatpamAction, ubahSatpamAction, ubahStatusSatpamAction } from "@/modules/satpam/actions";
import type { BarisSatpam } from "@/modules/satpam/queries";
import { satpamSchema, type SatpamInput } from "@/modules/satpam/schema";
import { LABEL_JABATAN, LABEL_TIM } from "@/modules/satpam/skor";

type Dialognya =
  | { jenis: "tambah" }
  | { jenis: "edit" | "hapus" | "reset"; row: BarisSatpam }
  | { jenis: "akun"; nik: string; sandi: string }
  | { jenis: "status"; row: BarisSatpam; status: BarisSatpam["status"] }
  | null;

const opsi = (o: Record<string, string>) => Object.entries(o).map(([value, label]) => ({ value, label }));

// Data Satpam = Data Pegawai tanpa NITK dan Keterangan. Jabatan dan Tim dipilih dari daftar tetap.
const ISIAN: Isian[] = [
  { name: "nik", label: "NIK" },
  { name: "nama", label: "Nama lengkap dan gelar" },
  { name: "jabatan", label: "Jabatan", options: opsi(LABEL_JABATAN) },
  { name: "tim", label: "Tim", options: opsi(LABEL_TIM) },
  { name: "mulaiKerja", label: "Mulai Kerja", tanggal: true },
  { name: "email", label: "Email" },
  { name: "telepon", label: "No Telp (opsional)" },
  { name: "status", label: "Status", options: STATUS.map((s) => ({ value: s, label: LABEL_STATUS[s] })) },
];
const KOSONG = { nik: "", nama: "", jabatan: "", tim: "", unitKerjaId: "", mulaiKerja: "", email: "", telepon: "", status: "AKTIF" };

export function TabelSatpam({ filter, rows, aksi, unitOpsi }: { filter: React.ReactNode; rows: BarisSatpam[]; aksi?: React.ReactNode; unitOpsi: { value: string; label: string }[] }) {
  const router = useRouter();
  const [dialog, setDialog] = useState<Dialognya>(null);
  const tutup = () => setDialog(null);

  async function jalankan<T>(aksi: Promise<Hasil<T>>, pesan: string) {
    const hasil = await aksi;
    if (hasil.ok) toast.success(pesan);
    else toast.error(hasil.pesan);
    router.refresh();
    return hasil;
  }

  return (
    <>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <h1 className="mr-auto text-2xl font-semibold tracking-tight">Data Satpam</h1>
        {aksi}
        <Button size="lg" onClick={() => setDialog({ jenis: "tambah" })}>
          + Tambah
        </Button>
      </div>
      {filter}
      <p className="mb-2 text-muted-foreground">{rows.length} satpam ditemukan</p>

      <div className="kartu overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow>
              {["No", "NIK", "Nama", "Jabatan", "Tim", "Unit Kerja", "Mulai Kerja", "Masa Kerja", "Email", "No Telp", "Status", "Aksi"].map((h) => (
                <TableHead key={h}>{h}</TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((r, i) => (
              <TableRow key={r.id} className="h-11">
                <TableCell>{i + 1}</TableCell>
                <TableCell>{r.nik}</TableCell>
                <TableCell className="font-medium">{r.nama}</TableCell>
                <TableCell>{LABEL_JABATAN[r.jabatan]}</TableCell>
                <TableCell>{r.tim.replace("_", " ")}</TableCell>
                <TableCell>{r.unitKerja || "-"}</TableCell>
                <TableCell>{r.mulaiKerja}</TableCell>
                <TableCell>{r.masaKerja}</TableCell>
                <TableCell>{r.email}</TableCell>
                <TableCell>{r.telepon || "-"}</TableCell>
                <TableCell>
                  <StatusPegawaiBadge status={r.status} />
                </TableCell>
                <TableCell>
                  <MenuAksi
                    label={`Aksi untuk ${r.nama}`}
                    item={[
                      { label: "Edit", ikon: <Pencil aria-hidden className="size-4" />, onPilih: () => setDialog({ jenis: "edit", row: r }) },
                      ...STATUS.filter((st) => st !== r.status).map((st) => ({
                        label: `Ubah status: ${LABEL_STATUS[st]}`,
                        ikon: <Repeat aria-hidden className="size-4" />,
                        onPilih: () => setDialog({ jenis: "status", row: r, status: st }),
                      })),
                      { label: "Reset sandi / buat akun", ikon: <KeyRound aria-hidden className="size-4" />, onPilih: () => setDialog({ jenis: "reset", row: r }), pemisah: true },
                      { label: "Hapus", ikon: <Trash2 aria-hidden className="size-4" />, onPilih: () => setDialog({ jenis: "hapus", row: r }), berbahaya: true },
                    ]}
                  />
                </TableCell>
              </TableRow>
            ))}
            {rows.length === 0 && (
              <TableRow>
                <TableCell colSpan={11} className="py-8 text-center">
                  Belum ada satpam yang cocok. Klik + Tambah untuk menambahkan.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      {(dialog?.jenis === "tambah" || dialog?.jenis === "edit") && (
        <FormPanel<unknown>
          judul={dialog.jenis === "tambah" ? "Tambah Satpam" : "Edit Satpam"}
          isian={(dialog.jenis === "edit" ? ISIAN.map((f) => (f.name === "nik" ? { ...f, readOnly: true } : f)) : ISIAN).flatMap((f) => (f.name === "tim" ? [f, { name: "unitKerjaId", label: "Unit Kerja (opsional, harus milik tim)", options: unitOpsi }] : [f]))}
          schema={satpamSchema}
          awal={dialog.jenis === "edit" ? { ...dialog.row } : KOSONG}
          simpan={(v) => (dialog.jenis === "edit" ? ubahSatpamAction(dialog.row.id, v as SatpamInput) : tambahSatpamAction(v as SatpamInput))}
          berhasil={(data) => {
            if (data) setDialog({ jenis: "akun", ...(data as { nik: string; sandi: string }) });
          }}
          tutup={tutup}
        />
      )}

      {dialog?.jenis === "reset" && (
        <Konfirmasi
          judul="Reset kata sandi?"
          pesan={`Kata sandi ${dialog.row.nama} diganti dengan kata sandi sementara (akun dibuat bila belum ada).`}
          tombol="Reset"
          tutup={tutup}
          lanjut={async () => {
            const hasil = await jalankan(resetAkunSatpamAction(dialog.row.id), "Kata sandi direset.");
            // Ditunda satu tick supaya tutup() milik Konfirmasi tidak menimpa dialog akun.
            if (hasil.ok) setTimeout(() => setDialog({ jenis: "akun", ...hasil.data }), 0);
          }}
        />
      )}

      {dialog?.jenis === "akun" && (
        <Dialog open onOpenChange={(o) => !o && tutup()}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Kata sandi sementara</DialogTitle>
              <DialogDescription>Hanya ditampilkan sekali. Sampaikan ke satpam; wajib diganti saat login pertama.</DialogDescription>
            </DialogHeader>
            <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
              <dt>NIK (untuk masuk)</dt>
              <dd className="break-all font-mono">{dialog.nik}</dd>
              <dt>Kata sandi</dt>
              <dd className="font-mono" data-testid="sandi-sementara">
                {dialog.sandi}
              </dd>
            </dl>
          </DialogContent>
        </Dialog>
      )}

      {dialog?.jenis === "hapus" && (
        <Konfirmasi
          judul="Hapus satpam?"
          pesan={`${dialog.row.nama} akan dihapus dari daftar. Nilai dan pendidikan yang pernah diinput tetap tersimpan.`}
          tombol="Hapus"
          berbahaya
          tutup={tutup}
          lanjut={async () => void (await jalankan(hapusSatpamAction(dialog.row.id), "Satpam dihapus."))}
        />
      )}

      {dialog?.jenis === "status" && (
        <Konfirmasi
          judul="Ubah status satpam?"
          pesan={`Status ${dialog.row.nama} menjadi ${LABEL_STATUS[dialog.status]}. Hanya satpam berstatus Aktif yang ikut dinilai.`}
          tombol="Ubah"
          tutup={tutup}
          lanjut={async () => void (await jalankan(ubahStatusSatpamAction(dialog.row.id, dialog.status), "Status diubah."))}
        />
      )}
    </>
  );
}

"use client";

import { flexRender, getCoreRowModel, useReactTable, type ColumnDef } from "@tanstack/react-table";
import { KeyRound, Pencil, Repeat, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { FormPanel, type Isian } from "@/components/form-panel";
import { Konfirmasi } from "@/components/konfirmasi";
import { MenuAksi } from "@/components/menu-aksi";
import { StatusPegawaiBadge } from "@/components/status-pegawai";
import { TombolEkspor } from "@/components/tombol-ekspor";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { Hasil } from "@/lib/hasil";
import { resetSandiAction } from "@/modules/akun/actions";
import { hapusPegawaiAction, tambahPegawaiAction, ubahPegawaiAction, ubahStatusAction } from "@/modules/pegawai/actions";
import type { BarisPegawai } from "@/modules/pegawai/queries";
import { KETERANGAN, LABEL_KETERANGAN, LABEL_STATUS, pegawaiSchema, STATUS, type PegawaiInput } from "@/modules/pegawai/schema";

type Dialognya =
  | { jenis: "tambah" }
  | { jenis: "edit" | "hapus" | "reset"; row: BarisPegawai }
  | { jenis: "status"; row: BarisPegawai; status: BarisPegawai["status"] }
  | { jenis: "akun"; nik: string; sandi: string }
  | null;

type Props = {
  filter: React.ReactNode;
  rows: BarisPegawai[];
  total: number;
  awalNomor: number;
  unit: { value: string; label: string }[];
  jabatan: string[];
  sort: string;
  arah: "asc" | "desc";
  query: string;
};

const KOLOM: { id: keyof BarisPegawai; label: string }[] = [
  { id: "nik", label: "NIK" },
  { id: "nitk", label: "NITK" },
  { id: "nama", label: "Nama" },
  { id: "jabatan", label: "Jabatan" },
  { id: "usia", label: "Usia" },
  { id: "mulaiKerja", label: "Mulai Kerja" },
  { id: "masaKerja", label: "Masa Kerja" },
  { id: "email", label: "Email" },
  { id: "telepon", label: "No Telp" },
  { id: "keterangan", label: "Keterangan" },
  { id: "status", label: "Status" },
];

export function TabelPegawai({ filter, rows, total, awalNomor, unit, jabatan, sort, arah, query }: Props) {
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

  const columns: ColumnDef<BarisPegawai>[] = [
    { id: "no", header: "No", cell: (c) => awalNomor + c.row.index + 1 },
    ...KOLOM.map<ColumnDef<BarisPegawai>>((k) => ({
      id: k.id,
      header: k.label,
      cell: ({ row: { original: p } }) =>
        k.id === "status" ? <StatusPegawaiBadge status={p.status} /> : k.id === "jabatan" ? p.jabatanTampil : k.id === "keterangan" ? LABEL_KETERANGAN[p.keterangan as keyof typeof LABEL_KETERANGAN] ?? "-" : p[k.id] || "-",
    })),
    {
      id: "aksi",
      header: "Aksi",
      cell: ({ row: { original: p } }) => (
        <MenuAksi
          label={`Aksi untuk ${p.nama}`}
          item={[
            { label: "Edit", ikon: <Pencil aria-hidden className="size-4" />, onPilih: () => setDialog({ jenis: "edit", row: p }) },
            ...STATUS.filter((st) => st !== p.status).map((st) => ({
              label: `Ubah status: ${LABEL_STATUS[st]}`,
              ikon: <Repeat aria-hidden className="size-4" />,
              onPilih: () => setDialog({ jenis: "status", row: p, status: st }),
            })),
            { label: "Reset sandi", ikon: <KeyRound aria-hidden className="size-4" />, onPilih: () => setDialog({ jenis: "reset", row: p }), pemisah: true },
            { label: "Hapus", ikon: <Trash2 aria-hidden className="size-4" />, onPilih: () => setDialog({ jenis: "hapus", row: p }), berbahaya: true },
          ]}
        />
      ),
    },
  ];

  // Sortir dan paginasi dikerjakan server; TanStack hanya menggambar baris.
  // eslint-disable-next-line react-hooks/incompatible-library
  const table = useReactTable({ data: rows, columns, getCoreRowModel: getCoreRowModel(), manualSorting: true });

  const hrefSortir = (id: string) => {
    const q = new URLSearchParams(query);
    q.set("sort", id);
    q.set("arah", sort === id && arah === "asc" ? "desc" : "asc");
    q.delete("hal");
    return `/pegawai?${q}`;
  };

  const isian: Isian[] = [
    { name: "nik", label: "NIK", readOnly: dialog?.jenis === "edit" },
    { name: "nitk", label: "NITK (opsional)" },
    { name: "nama", label: "Nama lengkap dan gelar" },
    { name: "jabatan", label: "Jabatan", bolehBaru: true, options: [...new Set(["Kepala Bagian", "Kepala Tata Usaha", "Staff", ...jabatan])].map((j) => ({ value: j, label: j })) },
    { name: "unitKerjaId", label: "Unit Kerja", options: unit },
    { name: "tanggalLahir", label: "Tanggal Lahir (opsional)", tanggal: true },
    { name: "mulaiKerja", label: "Mulai Kerja", tanggal: true },
    { name: "email", label: "Email" },
    { name: "telepon", label: "No Telp (opsional)" },
    { name: "keterangan", label: "Keterangan", options: KETERANGAN.map((k) => ({ value: k, label: LABEL_KETERANGAN[k] })) },
    { name: "status", label: "Status", options: STATUS.map((s) => ({ value: s, label: LABEL_STATUS[s] })) },
  ];
  const kosong = { nik: "", nitk: "", nama: "", jabatan: "", unitKerjaId: "", tanggalLahir: "", mulaiKerja: "", email: "", telepon: "", keterangan: "", status: "AKTIF" };

  return (
    <>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <h1 className="mr-auto text-2xl font-semibold tracking-tight">Data Pegawai</h1>
        <TombolEkspor jenis="pegawai" query={query} />
        <Button asChild variant="outline" size="lg">
          <Link href="/pegawai/impor">Impor Excel</Link>
        </Button>
        <Button size="lg" onClick={() => setDialog({ jenis: "tambah" })}>
          + Tambah
        </Button>
      </div>
      {filter}
      <p className="mb-2 text-muted-foreground">{total} pegawai ditemukan</p>

      <div className="kartu overflow-hidden">
        <Table halaman={false}>
          <TableHeader>
            {table.getHeaderGroups().map((g) => (
              <TableRow key={g.id}>
                {g.headers.map((h) => (
                  <TableHead
                    key={h.id}
                    aria-sort={sort === h.id ? (arah === "asc" ? "ascending" : "descending") : undefined}
                    className={h.id === "nama" ? "sticky left-0 z-10" : h.id === "aksi" ? "sticky right-0 max-md:static" : undefined}
                  >
                    {h.id === "no" || h.id === "aksi" || h.id === "masaKerja" ? (
                      flexRender(h.column.columnDef.header, h.getContext())
                    ) : (
                      <Link href={hrefSortir(h.id)} className="inline-flex min-h-11 items-center gap-1 hover:underline">
                        {flexRender(h.column.columnDef.header, h.getContext())}
                        {sort === h.id && <span aria-hidden>{arah === "asc" ? "▲" : "▼"}</span>}
                      </Link>
                    )}
                  </TableHead>
                ))}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody>
            {table.getRowModel().rows.map((r) => (
              <TableRow key={r.original.id} className="h-11">
                {r.getVisibleCells().map((c) => (
                  <TableCell key={c.id} className={c.column.id === "nama" ? "sticky left-0 bg-card font-medium" : c.column.id === "aksi" ? "sticky right-0 border-l bg-card max-md:static" : undefined}>
                    {flexRender(c.column.columnDef.cell, c.getContext())}
                  </TableCell>
                ))}
              </TableRow>
            ))}
            {rows.length === 0 && (
              <TableRow>
                <TableCell colSpan={columns.length} className="py-8 text-center">
                  Belum ada pegawai yang cocok. Tambah satu per satu atau impor dari Excel.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      {(dialog?.jenis === "tambah" || dialog?.jenis === "edit") && (
        <FormPanel<unknown>
          judul={dialog.jenis === "tambah" ? "Tambah Pegawai" : "Edit Pegawai"}
          isian={isian}
          schema={pegawaiSchema}
          awal={dialog.jenis === "edit" ? { ...dialog.row } : kosong}
          simpan={(v) =>
            dialog.jenis === "edit"
              ? ubahPegawaiAction(dialog.row.id, v as PegawaiInput)
              : tambahPegawaiAction(v as PegawaiInput)
          }
          berhasil={(data) => {
            if (data) setDialog({ jenis: "akun", ...(data as { nik: string; sandi: string }) });
          }}
          tutup={tutup}
        />
      )}

      {dialog?.jenis === "hapus" && (
        <Konfirmasi
          judul="Hapus pegawai?"
          pesan={`${dialog.row.nama} akan dihapus dari daftar dan akunnya dinonaktifkan. Rekam jejak lama tetap tersimpan.`}
          tombol="Hapus"
          berbahaya
          tutup={tutup}
          lanjut={async () => void (await jalankan(hapusPegawaiAction(dialog.row.id), "Pegawai dihapus."))}
        />
      )}

      {dialog?.jenis === "status" && (
        <Konfirmasi
          judul="Ubah status pegawai?"
          pesan={`Status ${dialog.row.nama} menjadi ${LABEL_STATUS[dialog.status]}. ${
            dialog.status === "AKTIF" ? "Akun loginnya diaktifkan." : "Akun loginnya dinonaktifkan."
          }`}
          tombol="Ubah"
          tutup={tutup}
          lanjut={async () => void (await jalankan(ubahStatusAction(dialog.row.id, dialog.status), "Status diubah."))}
        />
      )}

      {dialog?.jenis === "reset" && (
        <Konfirmasi
          judul="Reset kata sandi?"
          pesan={`Kata sandi ${dialog.row.nama} diganti dengan kata sandi sementara.`}
          tombol="Reset"
          tutup={tutup}
          lanjut={async () => {
            const hasil = await jalankan(resetSandiAction(dialog.row.id), "Kata sandi direset.");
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
              <DialogDescription>
                Hanya ditampilkan sekali. Sampaikan ke pegawai; wajib diganti saat login pertama.
              </DialogDescription>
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
    </>
  );
}

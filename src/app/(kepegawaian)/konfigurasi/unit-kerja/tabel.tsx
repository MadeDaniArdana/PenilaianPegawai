"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Konfirmasi } from "@/components/konfirmasi";
import { FormPanel, type Isian } from "@/components/form-panel";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { hapusUnitAction, simpanUnitAction } from "@/modules/unit-kerja/actions";
import { JENIS, LABEL_JENIS, unitKerjaSchema, type UnitKerjaInput } from "@/modules/unit-kerja/schema";

type Baris = { id: string; nama: string; jenis: keyof typeof LABEL_JENIS };

const ISIAN: Isian[] = [
  { name: "nama", label: "Nama unit" },
  { name: "jenis", label: "Jenis unit", options: JENIS.map((j) => ({ value: j, label: LABEL_JENIS[j] })) },
];

export function TabelUnit({ rows }: { rows: Baris[] }) {
  const [form, setForm] = useState<Baris | "baru" | null>(null);
  const [hapus, setHapus] = useState<Baris | null>(null);
  return (
    <>
      <div className="mb-3 flex items-center gap-2">
        <h1 className="mr-auto text-2xl font-semibold tracking-tight">Unit Kerja</h1>
        <Button size="lg" onClick={() => setForm("baru")}>
          + Tambah
        </Button>
      </div>
      <div className="kartu overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Nama</TableHead>
              <TableHead>Jenis</TableHead>
              <TableHead>Aksi</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((u) => (
              <TableRow key={u.id} className="h-11">
                <TableCell className="font-medium">{u.nama}</TableCell>
                <TableCell>{LABEL_JENIS[u.jenis]}</TableCell>
                <TableCell>
                  <div className="flex gap-2">
                    <Button variant="outline" size="lg" onClick={() => setForm(u)}>
                      Edit
                    </Button>
                    <Button variant="destructive" size="lg" onClick={() => setHapus(u)}>
                      Hapus
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ))}
            {rows.length === 0 && (
              <TableRow>
                <TableCell colSpan={3} className="py-8 text-center">
                  Belum ada unit kerja.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
      {hapus && (
        <Konfirmasi
          judul="Hapus unit kerja?"
          pesan={`Unit "${hapus.nama}" akan dihapus. Unit yang masih dipakai pegawai tidak bisa dihapus.`}
          tombol="Hapus"
          berbahaya
          tutup={() => setHapus(null)}
          lanjut={async () => {
            const hasil = await hapusUnitAction(hapus.id);
            if (hasil.ok) toast.success("Unit kerja dihapus.");
            else toast.error(hasil.pesan);
          }}
        />
      )}
      {form && (
        <FormPanel
          judul={form === "baru" ? "Tambah Unit Kerja" : "Edit Unit Kerja"}
          keterangan="Dipakai pada data pegawai dan filter."
          isian={ISIAN}
          schema={unitKerjaSchema}
          awal={form === "baru" ? { nama: "", jenis: "" } : { nama: form.nama, jenis: form.jenis }}
          simpan={(v) => simpanUnitAction(form === "baru" ? null : form.id, v as UnitKerjaInput)}
          tutup={() => setForm(null)}
        />
      )}
    </>
  );
}

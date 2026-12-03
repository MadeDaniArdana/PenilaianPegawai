"use client";

import { useState } from "react";
import { toast } from "sonner";
import { FormPanel, type Isian } from "@/components/form-panel";
import { Konfirmasi } from "@/components/konfirmasi";
import { MenuAksi } from "@/components/menu-aksi";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { LABEL_JABATAN, LABEL_TIM, NAMA_TIM } from "@/modules/satpam/skor";
import { hapusUnitSatpamAction, simpanUnitSatpamAction } from "@/modules/unit-kerja-satpam/actions";
import { TIM, unitSatpamSchema, type UnitSatpamInput } from "@/modules/unit-kerja-satpam/schema";

type Baris = { id: string; nama: string; tim: (typeof TIM)[number]; satpam: number };

const ISIAN: Isian[] = [
  { name: "nama", label: "Nama unit" },
  { name: "tim", label: "Jenis (tim)", options: TIM.map((t) => ({ value: t, label: LABEL_TIM[t] })) },
];

export function TabelUnitSatpam({ rows }: { rows: Baris[] }) {
  const [form, setForm] = useState<Baris | "baru" | null>(null);
  const [hapus, setHapus] = useState<Baris | null>(null);
  return (
    <>
      <div className="mb-3 flex items-center gap-2">
        <h1 className="mr-auto text-2xl font-semibold tracking-tight">Unit Kerja Satpam</h1>
        <Button size="lg" onClick={() => setForm("baru")}>
          + Tambah
        </Button>
      </div>
      <div className="grid gap-4 lg:grid-cols-[2fr_1fr]">
        <div className="kartu overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Jenis</TableHead>
                <TableHead>Unit Kerja</TableHead>
                <TableHead>Satpam</TableHead>
                <TableHead>Aksi</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((u) => (
                <TableRow key={u.id} className="h-11">
                  <TableCell>{NAMA_TIM[u.tim]}</TableCell>
                  <TableCell className="font-medium">{u.nama}</TableCell>
                  <TableCell>{u.satpam}</TableCell>
                  <TableCell>
                    <MenuAksi
                      label={`Aksi untuk ${u.nama}`}
                      item={[
                        { label: "Edit", onPilih: () => setForm(u) },
                        { label: "Hapus", berbahaya: true, pemisah: true, onPilih: () => setHapus(u) },
                      ]}
                    />
                  </TableCell>
                </TableRow>
              ))}
              {rows.length === 0 && (
                <TableRow>
                  <TableCell colSpan={4} className="py-8 text-center">
                    Belum ada unit kerja satpam.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
        <section className="kartu content-start p-4">
          <h2 className="mb-2 font-semibold">Jabatan</h2>
          <ul className="list-disc pl-5">
            {Object.values(LABEL_JABATAN).map((j) => (
              <li key={j}>{j}</li>
            ))}
          </ul>
          <p className="mt-2 text-muted-foreground">Jabatan satpam bersifat tetap. Satpam dipasang ke unit kerja lewat menu Data Satpam.</p>
        </section>
      </div>
      {hapus && (
        <Konfirmasi
          judul="Hapus unit kerja?"
          pesan={`Unit "${hapus.nama}" akan dihapus. Unit yang masih dipakai satpam tidak bisa dihapus.`}
          tombol="Hapus"
          berbahaya
          tutup={() => setHapus(null)}
          lanjut={async () => {
            const hasil = await hapusUnitSatpamAction(hapus.id);
            if (hasil.ok) toast.success("Unit kerja dihapus.");
            else toast.error(hasil.pesan);
          }}
        />
      )}
      {form && (
        <FormPanel
          judul={form === "baru" ? "Tambah Unit Kerja Satpam" : "Edit Unit Kerja Satpam"}
          keterangan="Lokasi jaga di bawah satu tim."
          isian={ISIAN}
          schema={unitSatpamSchema}
          awal={form === "baru" ? { nama: "", tim: "" } : { nama: form.nama, tim: form.tim }}
          simpan={(v) => simpanUnitSatpamAction(form === "baru" ? null : form.id, v as UnitSatpamInput)}
          tutup={() => setForm(null)}
        />
      )}
    </>
  );
}

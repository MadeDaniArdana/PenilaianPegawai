"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { FormPanel, type Isian } from "@/components/form-panel";
import { Konfirmasi } from "@/components/konfirmasi";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { aktifkanPeriodeAction, hapusPeriodeAction, simpanPeriodeAction } from "@/modules/periode/actions";
import { LABEL_SEMESTER, SEMESTER_FORM, periodeSchema, type PeriodeInput } from "@/modules/periode/schema";

type Baris = {
  id: string;
  tahunAkademik: string;
  semester: keyof typeof LABEL_SEMESTER;
  mulai: string;
  selesai: string;
  aktif: boolean;
  ditutup: boolean;
};

const ISIAN: Isian[] = [
  { name: "tahunAkademik", label: "Tahun Akademik", placeholder: "2026/2027" },
  {
    name: "semester",
    label: "Semester",
    options: Object.entries(SEMESTER_FORM).map(([value, label]) => ({ value, label })),
  },
  { name: "mulai", label: "Tanggal mulai", tanggal: true },
  { name: "selesai", label: "Tanggal selesai", tanggal: true },
];

export function TabelPeriode({ rows }: { rows: Baris[] }) {
  const router = useRouter();
  const [form, setForm] = useState<Baris | "baru" | null>(null);
  const [aktifkan, setAktifkan] = useState<Baris | null>(null);
  const [hapus, setHapus] = useState<Baris | null>(null);
  const nama = (p: Baris) => `${p.tahunAkademik} ${LABEL_SEMESTER[p.semester]}`;

  return (
    <>
      <div className="mb-3 flex items-center gap-2">
        <h1 className="mr-auto text-2xl font-semibold tracking-tight">Periode</h1>
        <Button size="lg" onClick={() => setForm("baru")}>
          + Tambah
        </Button>
      </div>
      <div className="kartu overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow>
              {["Periode", "Mulai", "Selesai", "Status", "Aksi"].map((h) => (
                <TableHead key={h}>{h}</TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((p) => (
              <TableRow key={p.id} className="h-11">
                <TableCell className="font-medium">{nama(p)}</TableCell>
                <TableCell>{p.mulai}</TableCell>
                <TableCell>{p.selesai}</TableCell>
                <TableCell>
                  <Badge variant={p.aktif ? "default" : "secondary"}>
                    {p.ditutup ? "Ditutup" : p.aktif ? "Aktif" : "Tidak aktif"}
                  </Badge>
                </TableCell>
                <TableCell className="flex gap-1">
                  {p.semester === "GANJIL_GENAP" && <span className="text-muted-foreground">Otomatis: rata-rata Ganjil dan Genap</span>}
                  {!p.ditutup && p.semester !== "GANJIL_GENAP" && (
                    <Button variant="outline" size="lg" onClick={() => setForm(p)}>
                      Edit
                    </Button>
                  )}
                  {!p.ditutup && !p.aktif && p.semester !== "GANJIL_GENAP" && (
                    <Button variant="outline" size="lg" onClick={() => setAktifkan(p)}>
                      Aktifkan
                    </Button>
                  )}
                  {!p.ditutup && p.semester !== "GANJIL_GENAP" && (
                    <Button variant="destructive" size="lg" onClick={() => setHapus(p)}>
                      Hapus
                    </Button>
                  )}
                </TableCell>
              </TableRow>
            ))}
            {rows.length === 0 && (
              <TableRow>
                <TableCell colSpan={5} className="py-8 text-center">
                  Belum ada periode. Tambahkan periode pertama.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      {form && (
        <FormPanel
          judul={form === "baru" ? "Tambah Periode" : "Edit Periode"}
          isian={ISIAN}
          schema={periodeSchema}
          awal={form === "baru" ? { tahunAkademik: "", semester: "", mulai: "", selesai: "" } : { ...form, aktif: "", ditutup: "" }}
          simpan={(v) => simpanPeriodeAction(form === "baru" ? null : form.id, v as PeriodeInput)}
          tutup={() => setForm(null)}
        />
      )}
      {hapus && (
        <Konfirmasi
          judul="Hapus periode?"
          pesan={`${nama(hapus)} akan dihapus. Periode yang sudah berisi nilai kinerja tidak bisa dihapus.`}
          tombol="Hapus"
          berbahaya
          tutup={() => setHapus(null)}
          lanjut={async () => {
            const r = await hapusPeriodeAction(hapus.id);
            if (r.ok) toast.success("Periode dihapus.");
            else toast.error(r.pesan);
            router.refresh();
          }}
        />
      )}
      {aktifkan && (
        <Konfirmasi
          judul="Aktifkan periode?"
          pesan={`${nama(aktifkan)} menjadi periode aktif; periode aktif sebelumnya dinonaktifkan.`}
          tombol="Aktifkan"
          tutup={() => setAktifkan(null)}
          lanjut={async () => {
            const r = await aktifkanPeriodeAction(aktifkan.id);
            if (r.ok) toast.success("Periode diaktifkan.");
            else toast.error(r.pesan);
            router.refresh();
          }}
        />
      )}
    </>
  );
}

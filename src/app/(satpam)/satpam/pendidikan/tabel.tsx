"use client";

import { Pencil, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { Field, inputClass } from "@/components/field";
import { TombolEkspor } from "@/components/tombol-ekspor";
import { MenuAksi } from "@/components/menu-aksi";
import { Konfirmasi } from "@/components/konfirmasi";
import { LencanaStatus } from "@/components/lencana-status";
import { PilihanCari } from "@/components/pilihan-cari";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatUkuran, MAKS_BYTE_BUKTI, pesanTerlaluBesar } from "@/lib/batas-berkas";
import { JENJANG } from "@/lib/scoring/jenjang";
import { hapusPendidikanAction, simpanPendidikanAction, simpanPendidikanSayaAction } from "@/modules/satpam/actions";
import type { BarisPendidikanSatpam } from "@/modules/satpam/queries";

type Dialognya = { jenis: "tambah" } | { jenis: "edit" | "hapus"; row: BarisPendidikanSatpam } | null;
type Opsi = { value: string; label: string }[];

const OPSI_JENJANG: Opsi = Object.entries(JENJANG).map(([value, label]) => ({ value, label }));

/** Sama dengan form Pendidikan pegawai: jenjang, jurusan, asal, tahun lulus, serta ijazah dan transkrip (wajib). */
type BarisForm = Pick<BarisPendidikanSatpam, "id" | "satpamId" | "jenjang" | "jurusan" | "institusi" | "tahunLulus" | "ijazah" | "transkrip"> & { nama?: string; nik?: string };

/** `saya`: satpam mengisi data sendiri (tanpa pilihan satpam; masuk antrean Validasi). */
export function FormPendidikan({ satpam, row, tutup, saya }: { satpam?: Opsi; row?: BarisForm; tutup: () => void; saya?: boolean }) {
  const router = useRouter();
  const [galat, setGalat] = useState<Record<string, string>>({});
  const [proses, setProses] = useState(false);

  async function kirim(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const baru: Record<string, string> = {};
    for (const nama of ["ijazah", "transkrip"]) {
      const f = form.get(nama);
      if (f instanceof File && f.size > MAKS_BYTE_BUKTI) baru[nama] = pesanTerlaluBesar(f.size);
    }
    if (!saya && !row && !form.get("satpamId")) baru.satpamId = "Satpam wajib dipilih.";
    setGalat(baru);
    if (Object.keys(baru).length) return;

    setProses(true);
    const hasil = saya
      ? await simpanPendidikanSayaAction(row?.id ?? null, form)
      : await simpanPendidikanAction(row ? row.satpamId : String(form.get("satpamId")), row?.id ?? null, form);
    setProses(false);
    if (!hasil.ok) {
      setGalat(hasil.errors ?? {});
      toast.error(hasil.pesan);
      return;
    }
    toast.success("Data tersimpan.");
    router.refresh();
    tutup();
  }

  const baris = (nama: "ijazah" | "transkrip", label: string) => (
    <Field id={nama} label={`${label} (wajib, maks. 5 MB)`} error={galat[nama]}>
      <Input id={nama} name={nama} type="file" className={`${inputClass} pt-2`} aria-invalid={!!galat[nama]} />
      {row?.[nama] && <p className="text-xs text-muted-foreground">Tersimpan: {row[nama]!.namaAsli}. Pilih berkas lagi hanya untuk menggantinya.</p>}
    </Field>
  );

  return (
    <Dialog open onOpenChange={(o) => !o && tutup()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{row ? "Edit Pendidikan Satpam" : "Tambah Pendidikan Satpam"}</DialogTitle>
          <DialogDescription>{saya ? "Ijazah dan transkrip wajib dilampirkan. Data baru divalidasi Kepegawaian dulu." : "Ijazah dan transkrip wajib dilampirkan."}</DialogDescription>
        </DialogHeader>
        <form onSubmit={kirim} noValidate className="grid gap-4">
          {saya ? null : row ? (
            <Field id="satpam" label="Satpam">
              <Input id="satpam" value={`${row.nama} (${row.nik})`} readOnly className={inputClass} />
            </Field>
          ) : (
            <Field id="satpamId" label="Satpam" error={galat.satpamId}>
              <PilihanCari id="satpamId" name="satpamId" label="Satpam" opsi={satpam ?? []} defaultValue="" />
            </Field>
          )}
          <Field id="jenjang" label="Jenjang" error={galat.jenjang}>
            <PilihanCari id="jenjang" name="jenjang" label="Jenjang" opsi={OPSI_JENJANG} defaultValue={row?.jenjang ?? ""} />
          </Field>
          <Field id="jurusan" label="Jurusan" error={galat.jurusan}>
            <Input id="jurusan" name="jurusan" defaultValue={row?.jurusan} className={inputClass} aria-invalid={!!galat.jurusan} />
          </Field>
          <Field id="institusi" label="Asal sekolah atau perguruan tinggi" error={galat.institusi}>
            <Input id="institusi" name="institusi" defaultValue={row?.institusi} className={inputClass} aria-invalid={!!galat.institusi} />
          </Field>
          <Field id="tahunLulus" label="Tahun lulus" error={galat.tahunLulus}>
            <Input id="tahunLulus" name="tahunLulus" inputMode="numeric" defaultValue={row?.tahunLulus} className={inputClass} aria-invalid={!!galat.tahunLulus} />
          </Field>
          {baris("ijazah", "Ijazah")}
          {baris("transkrip", "Transkrip")}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" size="lg" onClick={tutup}>
              Batal
            </Button>
            <Button type="submit" size="lg" disabled={proses}>
              {proses ? "Mengunggah..." : "Simpan"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export const Unduh = ({ b }: { b: { id: string; namaAsli: string } | null }) =>
  b ? (
    <a className="underline" href={`/api/berkas/${b.id}`} title={b.namaAsli}>
      Unduh
    </a>
  ) : (
    <span className="text-muted-foreground">-</span>
  );

export function TabelPendidikan({ rows, satpam }: { rows: BarisPendidikanSatpam[]; satpam: Opsi }) {
  const router = useRouter();
  const [dialog, setDialog] = useState<Dialognya>(null);
  const tutup = () => setDialog(null);

  return (
    <>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <h1 className="mr-auto text-2xl font-semibold tracking-tight">Pendidikan Satpam</h1>
        <TombolEkspor jenis="satpam-pendidikan" query="" />
        <Button size="lg" onClick={() => setDialog({ jenis: "tambah" })}>
          + Tambah
        </Button>
      </div>
      <p className="mb-2 text-muted-foreground">{rows.length} data pendidikan</p>
      <div className="kartu overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow>
              {["No", "NIK", "Nama Satpam", "Jenjang", "Jurusan", "Asal sekolah atau perguruan tinggi", "Tahun lulus", "Ijazah", "Transkrip", "Status", "Aksi"].map((h) => (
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
                  <MenuAksi
                    label={`Aksi untuk ${r.institusi}`}
                    item={[
                      { label: "Edit", ikon: <Pencil aria-hidden className="size-4" />, onPilih: () => setDialog({ jenis: "edit", row: r }) },
                      { label: "Hapus", ikon: <Trash2 aria-hidden className="size-4" />, onPilih: () => setDialog({ jenis: "hapus", row: r }), berbahaya: true, pemisah: true },
                    ]}
                  />
                </TableCell>
              </TableRow>
            ))}
            {rows.length === 0 && (
              <TableRow>
                <TableCell colSpan={11} className="py-8 text-center">
                  Belum ada data pendidikan satpam.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      {dialog?.jenis === "tambah" && <FormPendidikan satpam={satpam} tutup={tutup} />}
      {dialog?.jenis === "edit" && <FormPendidikan satpam={satpam} row={dialog.row} tutup={tutup} />}
      {dialog?.jenis === "hapus" && (
        <Konfirmasi
          judul="Hapus data pendidikan?"
          pesan={`Pendidikan ${dialog.row.nama} (${dialog.row.institusi}) beserta ijazah dan transkripnya akan dihapus.`}
          tombol="Hapus"
          berbahaya
          tutup={tutup}
          lanjut={async () => {
            const hasil = await hapusPendidikanAction(dialog.row.id);
            if (hasil.ok) toast.success("Data dihapus.");
            else toast.error(hasil.pesan);
            router.refresh();
          }}
        />
      )}
      <p className="mt-3 text-xs text-muted-foreground">Ukuran berkas maksimal {formatUkuran(MAKS_BYTE_BUKTI)}.</p>
    </>
  );
}

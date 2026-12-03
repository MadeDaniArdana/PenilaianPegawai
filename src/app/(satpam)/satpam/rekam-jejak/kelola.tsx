"use client";

import { Pencil, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { Field, inputClass } from "@/components/field";
import { MenuAksi } from "@/components/menu-aksi";
import { Konfirmasi } from "@/components/konfirmasi";
import { LencanaStatus } from "@/components/lencana-status";
import { PilihanCari } from "@/components/pilihan-cari";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { MAKS_BYTE_BUKTI, pesanTerlaluBesar } from "@/lib/batas-berkas";
import { hapusKompetensiAction, simpanKompetensiAction, simpanKompetensiSayaAction } from "@/modules/satpam/actions";
import type { BarisKompetensiSatpam } from "@/modules/satpam/queries";
import { CONTOH_KOMPETENSI, LABEL_KOMPETENSI } from "@/modules/satpam/skor";

type Dialognya = { jenis: "tambah" } | { jenis: "edit" | "hapus"; row: BarisKompetensiSatpam } | null;
type Opsi = { value: string; label: string }[];
type Jenis = keyof typeof LABEL_KOMPETENSI;

const OPSI_JENIS: Opsi = Object.entries(LABEL_KOMPETENSI).map(([value, label]) => ({ value, label }));

/** Satu data kompetensi: jenis, keterangan, dan bukti (opsional, mis. SIM C). */
type BarisForm = Pick<BarisKompetensiSatpam, "id" | "satpamId" | "jenis" | "keterangan" | "bukti"> & { nama?: string; nik?: string };

/** `saya`: satpam mengisi sendiri; Tes Fisik tidak tersedia (hanya Kepegawaian) dan data masuk antrean Validasi. */
export function FormKompetensi({ satpam, row, tutup, saya }: { satpam?: Opsi; row?: BarisForm; tutup: () => void; saya?: boolean }) {
  const router = useRouter();
  const [galat, setGalat] = useState<Record<string, string>>({});
  const [proses, setProses] = useState(false);
  const [jenis, setJenis] = useState<string>(row?.jenis ?? "");

  async function kirim(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const baru: Record<string, string> = {};
    const bukti = form.get("bukti");
    if (bukti instanceof File && bukti.size > MAKS_BYTE_BUKTI) baru.bukti = pesanTerlaluBesar(bukti.size);
    if (!saya && !row && !form.get("satpamId")) baru.satpamId = "Satpam wajib dipilih.";
    setGalat(baru);
    if (Object.keys(baru).length) return;

    setProses(true);
    const hasil = saya
      ? await simpanKompetensiSayaAction(row?.id ?? null, form)
      : await simpanKompetensiAction(row ? row.satpamId : String(form.get("satpamId")), row?.id ?? null, form);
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

  return (
    <Dialog open onOpenChange={(o) => !o && tutup()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{row ? "Edit Kompetensi Satpam" : "Tambah Kompetensi Satpam"}</DialogTitle>
          <DialogDescription>Bukti boleh dikosongkan. Satu satpam boleh punya beberapa data pada jenis yang sama.</DialogDescription>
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
          <Field id="jenis" label="Kompetensi" error={galat.jenis}>
            <PilihanCari
              id="jenis"
              name="jenis"
              label="Kompetensi"
              opsi={saya ? OPSI_JENIS.filter((o) => o.value !== "TES_FISIK") : OPSI_JENIS}
              defaultValue={row?.jenis ?? ""}
              onChange={(e) => setJenis(e.target.value)}
            />
          </Field>
          <Field id="keterangan" label="Keterangan" error={galat.keterangan}>
            <Input
              id="keterangan"
              name="keterangan"
              defaultValue={row?.keterangan}
              placeholder={CONTOH_KOMPETENSI[jenis as Jenis] ?? "Pilih kompetensi dulu"}
              className={inputClass}
              aria-invalid={!!galat.keterangan}
            />
          </Field>
          <Field id="bukti" label="Bukti (opsional, maks. 5 MB)" error={galat.bukti}>
            <Input id="bukti" name="bukti" type="file" className={`${inputClass} pt-2`} aria-invalid={!!galat.bukti} />
            {row?.bukti && <p className="text-xs text-muted-foreground">Tersimpan: {row.bukti.namaAsli}. Pilih berkas lagi hanya untuk menggantinya.</p>}
          </Field>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" size="lg" onClick={tutup}>
              Batal
            </Button>
            <Button type="submit" size="lg" disabled={proses}>
              {proses ? "Menyimpan..." : "Simpan"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function KelolaKompetensi({ rows, satpam }: { rows: BarisKompetensiSatpam[]; satpam: Opsi }) {
  const router = useRouter();
  const [dialog, setDialog] = useState<Dialognya>(null);
  const tutup = () => setDialog(null);

  return (
    <section className="mt-8">
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <h2 className="mr-auto text-xl font-semibold tracking-tight">Data Kompetensi</h2>
        <Button size="lg" onClick={() => setDialog({ jenis: "tambah" })}>
          + Tambah
        </Button>
      </div>
      <div className="kartu overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow>
              {["No", "NIK", "Nama Satpam", "Kompetensi", "Keterangan", "Bukti", "Status", "Aksi"].map((h) => (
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
                <TableCell>{LABEL_KOMPETENSI[r.jenis]}</TableCell>
                <TableCell className="min-w-56 whitespace-normal">{r.keterangan}</TableCell>
                <TableCell>
                  {r.bukti ? (
                    <a className="underline" href={`/api/berkas/${r.bukti.id}`} title={r.bukti.namaAsli}>
                      Unduh
                    </a>
                  ) : (
                    <span className="text-muted-foreground">-</span>
                  )}
                </TableCell>
                <TableCell>
                  <LencanaStatus status={r.status} catatan={r.catatan} />
                </TableCell>
                <TableCell>
                  <MenuAksi
                    label={`Aksi untuk ${r.nama}`}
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
                <TableCell colSpan={8} className="py-8 text-center">
                  Belum ada data kompetensi. Klik + Tambah untuk menginput.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      {dialog?.jenis === "tambah" && <FormKompetensi satpam={satpam} tutup={tutup} />}
      {dialog?.jenis === "edit" && <FormKompetensi satpam={satpam} row={dialog.row} tutup={tutup} />}
      {dialog?.jenis === "hapus" && (
        <Konfirmasi
          judul="Hapus data kompetensi?"
          pesan={`${LABEL_KOMPETENSI[dialog.row.jenis]} ${dialog.row.nama} ("${dialog.row.keterangan}") beserta buktinya akan dihapus.`}
          tombol="Hapus"
          berbahaya
          tutup={tutup}
          lanjut={async () => {
            const hasil = await hapusKompetensiAction(dialog.row.id);
            if (hasil.ok) toast.success("Data dihapus.");
            else toast.error(hasil.pesan);
            router.refresh();
          }}
        />
      )}
    </section>
  );
}

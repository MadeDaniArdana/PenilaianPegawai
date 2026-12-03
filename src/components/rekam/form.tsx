"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm, type Resolver } from "react-hook-form";
import { toast } from "sonner";
import { Field, inputClass } from "@/components/field";
import { InputTanggal } from "@/components/input-tanggal";
import { PilihanCari } from "@/components/pilihan-cari";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { formatUkuran, MAKS_BYTE_BUKTI, pesanTerlaluBesar } from "@/lib/batas-berkas";
import { slotBukti } from "@/modules/validasi/tipe";
import { NAMA_KAMPUS } from "@/modules/pelatihan/schema";
import { simpanRekamAction } from "@/modules/validasi/actions";
import type { BarisRekam } from "@/modules/validasi/queries";
import type { Aksi } from "@/modules/validasi/service";
import type { DefJenis } from "@/modules/validasi/tipe";

export type Peserta = { id: string; label: string };

type Props = {
  def: DefJenis;
  baris: BarisRekam | null;
  admin: boolean;
  /** Untuk Kepegawaian saat menambah. */
  peserta?: Peserta[];
  namaSendiri?: string;
  tutup: () => void;
};

export function FormRekam({ def, baris, admin, peserta = [], namaSendiri, tutup }: Props) {
  const router = useRouter();
  const slot = slotBukti(def);
  const [berkas, setBerkas] = useState<Record<string, File | null>>({});
  const [galatBerkas, setGalatBerkas] = useState<Record<string, string | undefined>>({});
  const [dipilih, setDipilih] = useState<string[]>([]);
  const [cari, setCari] = useState("");
  const [galatPeserta, setGalatPeserta] = useState<string>();

  const {
    register,
    handleSubmit,
    getValues,
    watch,
    setValue,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<Record<string, string>>({
    resolver: zodResolver(def.schema as never) as unknown as Resolver<Record<string, string>>,
    defaultValues: baris?.nilai ?? Object.fromEntries(def.isian.map((f) => [f.name, ""])),
  });

  function pilihBerkas(field: string, f: File | undefined) {
    if (!f) return;
    const terlaluBesar = f.size > MAKS_BYTE_BUKTI;
    setGalatBerkas((g) => ({ ...g, [field]: terlaluBesar ? pesanTerlaluBesar(f.size) : undefined }));
    setBerkas((b) => ({ ...b, [field]: terlaluBesar ? null : f }));
  }

  const kirim = (aksi: Aksi) =>
    handleSubmit(async () => {
      const form = new FormData();
      for (const f of def.isian) form.set(f.name, getValues(f.name) ?? "");
      form.set("aksi", aksi);
      for (const [field, f] of Object.entries(berkas)) if (f) form.set(field, f);
      for (const id of dipilih) form.append("peserta", id);

      const hasil = await simpanRekamAction(def.slug, baris?.id ?? null, form);
      if (!hasil.ok) {
        for (const [k, v] of Object.entries(hasil.errors ?? {})) {
          if (slot.some((s) => s.field === k)) setGalatBerkas((g) => ({ ...g, [k]: v }));
          else if (k === "peserta") setGalatPeserta(v);
          else setError(k, { message: v }, { shouldFocus: true });
        }
        toast.error(hasil.pesan);
        return;
      }
      toast.success(
        aksi === "kirim" && baris?.status !== "DITERIMA" ? "Terkirim, menunggu validasi." : "Data tersimpan.",
      );
      router.refresh();
      tutup();
    });

  // Menunggu dan Diterima tidak berubah status saat disimpan; Draf/Ditolak/baru bisa dikirim.
  const belumKirim = !baris || baris.status === "DRAF" || baris.status === "DITOLAK";
  const utama: Aksi = belumKirim ? "kirim" : "simpan";
  const tampilPeserta = peserta.filter((p) => p.label.toLowerCase().includes(cari.toLowerCase()));
  const saranLembaga = def.slug === "pelatihan";

  return (
    <Dialog open onOpenChange={(o) => !o && tutup()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {baris ? "Ubah" : "Tambah"} {def.label}
          </DialogTitle>
          <DialogDescription>Tanggal ditulis dd/mm/yyyy.</DialogDescription>
        </DialogHeader>
        <form onSubmit={kirim(utama)} noValidate className="grid gap-4">
          {baris?.catatan && <p className="rounded-lg bg-red-50 p-2 text-red-900">Alasan ditolak: {baris.catatan}</p>}

          {!admin && <p>Peserta: {namaSendiri} (otomatis)</p>}
          {admin && baris && <p>Peserta: {baris.pegawai}</p>}
          {admin && !baris && (
            <fieldset className="grid gap-2">
              <legend className="mb-1 font-medium">Peserta ({dipilih.length} dipilih)</legend>
              <Input aria-label="Cari pegawai" placeholder="Cari pegawai..." value={cari} onChange={(e) => setCari(e.target.value)} />
              <div className="max-h-40 overflow-y-auto rounded-lg border p-2">
                {tampilPeserta.map((p) => (
                  <label key={p.id} className="flex min-h-9 items-center gap-2">
                    <input
                      type="checkbox"
                      checked={dipilih.includes(p.id)}
                      onChange={(e) => {
                        setGalatPeserta(undefined);
                        setDipilih((d) => (e.target.checked ? [...d, p.id] : d.filter((x) => x !== p.id)));
                      }}
                    />
                    {p.label}
                  </label>
                ))}
                {tampilPeserta.length === 0 && <p className="text-muted-foreground">Tidak ada pegawai aktif yang cocok.</p>}
              </div>
              {galatPeserta && (
                <p role="alert" className="text-xs text-destructive">
                  {galatPeserta}
                </p>
              )}
            </fieldset>
          )}

          {def.isian.map((f) => {
            const error = errors[f.name]?.message as string | undefined;
            const props = {
              id: f.name,
              "aria-invalid": !!error,
              "aria-describedby": error ? `${f.name}-galat` : undefined,
              ...register(f.name, {
                onChange: (e) => {
                  if (f.name === "kategori" && e.target.value === "INTERNAL" && !getValues("lembaga")) {
                    setValue("lembaga", NAMA_KAMPUS);
                  }
                },
              }),
            };
            return (
              <Field key={f.name} id={f.name} label={f.opsional ? `${f.label} (opsional)` : f.label} error={error}>
                {f.tipe === "pilih" ? (
                  <PilihanCari
                    label={f.label}
                    opsi={Object.entries(f.opsi!)
                      .filter(([value]) => admin || !f.opsiPegawai || f.opsiPegawai.includes(value))
                      .map(([value, label]) => ({ value, label }))}
                    {...props}
                  />
                ) : f.tipe === "tanggal" ? (
                  <InputTanggal id={f.name} aria-invalid={!!error} value={watch(f.name) ?? ""} onChange={(v) => setValue(f.name, v, { shouldDirty: true })} />
                ) : (
                  <Input
                    className={inputClass}
                    inputMode={f.tipe === "angka" ? "numeric" : undefined}
                    list={saranLembaga && f.name === "lembaga" ? "saran-lembaga" : undefined}
                    placeholder={f.name === "lembaga" ? "Pilih saran atau ketik nama lembaga" : undefined}
                    {...props}
                  />
                )}
              </Field>
            );
          })}
          {saranLembaga && (
            <datalist id="saran-lembaga">
              <option value={NAMA_KAMPUS} />
            </datalist>
          )}

          {slot.map((s) => {
            const tersimpan = baris?.[s.field]?.namaAsli;
            const dipilih = berkas[s.field];
            return (
              <div key={s.field} className="grid gap-1.5">
                <label
                  className="grid cursor-pointer gap-1 rounded-lg border-2 border-dashed p-4 text-center focus-within:border-ring"
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault();
                    pilihBerkas(s.field, e.dataTransfer.files[0]);
                  }}
                >
                  <span className="font-medium">
                    {s.label} {def.buktiWajib ? "(wajib, maks. 5 MB)" : "(opsional, maks. 5 MB)"}
                  </span>
                  <span className="text-muted-foreground">
                    {dipilih
                      ? `${dipilih.name} · ${formatUkuran(dipilih.size)} (klik untuk ganti)`
                      : tersimpan
                        ? `Tersimpan: ${tersimpan} (klik untuk ganti)`
                        : "Tarik berkas ke sini atau klik untuk memilih"}
                  </span>
                  <input type="file" aria-label={`Berkas ${s.label.toLowerCase()}`} className="sr-only" onChange={(e) => pilihBerkas(s.field, e.target.files?.[0])} />
                </label>
                {galatBerkas[s.field] && (
                  <p role="alert" className="text-xs text-destructive">
                    {galatBerkas[s.field]}
                  </p>
                )}
              </div>
            );
          })}

          <div className="flex flex-wrap justify-end gap-2">
            <Button type="button" variant="ghost" size="lg" onClick={tutup}>
              Batal
            </Button>
            {belumKirim && (
              <Button type="button" variant="outline" size="lg" disabled={isSubmitting} onClick={kirim("simpan")}>
                {baris?.status === "DITOLAK" ? "Simpan" : "Simpan Draf"}
              </Button>
            )}
            <Button type="submit" variant={admin && belumKirim ? "outline" : "default"} size="lg" disabled={isSubmitting}>
              {isSubmitting ? "Mengunggah..." : belumKirim ? "Kirim untuk Validasi" : "Simpan"}
            </Button>
            {admin && baris?.status !== "DITERIMA" && (
              <Button type="button" size="lg" disabled={isSubmitting} onClick={kirim("terima")}>
                Simpan & Terima
              </Button>
            )}
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

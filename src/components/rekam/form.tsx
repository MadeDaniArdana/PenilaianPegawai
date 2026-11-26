"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm, type Resolver } from "react-hook-form";
import { toast } from "sonner";
import { Field, inputClass, selectClass } from "@/components/field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { formatUkuran, MAKS_BYTE_BUKTI, pesanTerlaluBesar } from "@/lib/batas-berkas";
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
  const [berkas, setBerkas] = useState<File | null>(null);
  const [galatBerkas, setGalatBerkas] = useState<string>();
  const [dipilih, setDipilih] = useState<string[]>([]);
  const [cari, setCari] = useState("");
  const [galatPeserta, setGalatPeserta] = useState<string>();

  const {
    register,
    handleSubmit,
    getValues,
    setValue,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<Record<string, string>>({
    resolver: zodResolver(def.schema as never) as unknown as Resolver<Record<string, string>>,
    defaultValues: baris?.nilai ?? Object.fromEntries(def.isian.map((f) => [f.name, ""])),
  });

  function pilihBerkas(f: File | undefined) {
    if (!f) return;
    const terlaluBesar = f.size > MAKS_BYTE_BUKTI;
    setGalatBerkas(terlaluBesar ? pesanTerlaluBesar(f.size) : undefined);
    setBerkas(terlaluBesar ? null : f);
  }

  const kirim = (aksi: Aksi) =>
    handleSubmit(async () => {
      const form = new FormData();
      for (const f of def.isian) form.set(f.name, getValues(f.name) ?? "");
      form.set("aksi", aksi);
      if (berkas) form.set("berkas", berkas);
      for (const id of dipilih) form.append("peserta", id);

      const hasil = await simpanRekamAction(def.slug, baris?.id ?? null, form);
      if (!hasil.ok) {
        for (const [k, v] of Object.entries(hasil.errors ?? {})) {
          if (k === "berkas") setGalatBerkas(v);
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

  return (
    <Sheet open onOpenChange={(o) => !o && tutup()}>
      <SheetContent className="w-full overflow-y-auto sm:max-w-md">
        <SheetHeader>
          <SheetTitle>
            {baris ? "Ubah" : "Tambah"} {def.label}
          </SheetTitle>
          <SheetDescription>Tanggal ditulis dd/mm/yyyy.</SheetDescription>
        </SheetHeader>
        <form onSubmit={kirim(utama)} noValidate className="grid gap-4 px-4 pb-4">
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
                  <select className={selectClass} {...props}>
                    <option value="">Pilih...</option>
                    {Object.entries(f.opsi!)
                      .filter(([value]) => admin || !f.opsiPegawai || f.opsiPegawai.includes(value))
                      .map(([value, label]) => (
                        <option key={value} value={value}>
                          {label}
                        </option>
                      ))}
                  </select>
                ) : (
                  <Input
                    className={inputClass}
                    inputMode={f.tipe === "angka" ? "numeric" : undefined}
                    placeholder={f.tipe === "tanggal" ? "dd/mm/yyyy" : undefined}
                    {...props}
                  />
                )}
              </Field>
            );
          })}

          <div className="grid gap-1.5">
            <label
              className="grid cursor-pointer gap-1 rounded-lg border-2 border-dashed p-4 text-center focus-within:border-ring"
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                pilihBerkas(e.dataTransfer.files[0]);
              }}
            >
              <span className="font-medium">Bukti {def.buktiWajib ? "(wajib, maks. 5 MB)" : "(opsional, maks. 5 MB)"}</span>
              <span className="text-muted-foreground">
                {berkas
                  ? `${berkas.name} · ${formatUkuran(berkas.size)} (klik untuk ganti)`
                  : baris?.berkas
                    ? `Tersimpan: ${baris.berkas.namaAsli} (klik untuk ganti)`
                    : "Tarik berkas ke sini atau klik untuk memilih"}
              </span>
              <input type="file" aria-label="Berkas bukti" className="sr-only" onChange={(e) => pilihBerkas(e.target.files?.[0])} />
            </label>
            {galatBerkas && (
              <p role="alert" className="text-xs text-destructive">
                {galatBerkas}
              </p>
            )}
          </div>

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
      </SheetContent>
    </Sheet>
  );
}

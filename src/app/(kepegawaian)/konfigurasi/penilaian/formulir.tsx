"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm, type Resolver } from "react-hook-form";
import { toast } from "sonner";
import { Field, inputClass } from "@/components/field";
import { Konfirmasi } from "@/components/konfirmasi";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { Hasil } from "@/lib/hasil";
import { simpanKonfigurasiAction, simpanSkorAction } from "@/modules/penilaian/actions";
import { ISIAN_KONFIGURASI, KELOMPOK_SKOR, konfigurasiSchema, type Kelompok } from "@/modules/penilaian/schema";

type Skor = { kelompok: Kelompok; kunci: string; skor: string };

const DAMPAK =
  "Perubahan langsung memengaruhi nilai semua periode yang masih terbuka. Periode yang sudah ditutup tidak berubah.";

const rapi = (k: string) =>
  k
    .split(":")
    .map((s) => (s.length <= 3 ? s : s[0] + s.slice(1).toLowerCase()))
    .join(" - ");

export function FormKonfigurasi({
  bobot,
  skor,
  ambang,
}: {
  bobot: Record<string, string>;
  skor: Skor[];
  ambang: { cukup: number; baik: number; sangatBaik: number };
}) {
  const router = useRouter();
  const [nilaiSkor, setNilaiSkor] = useState(skor);
  const [tanya, setTanya] = useState<null | (() => Promise<Hasil<void>>)>(null);
  const {
    register,
    handleSubmit,
    getValues,
    formState: { errors },
  } = useForm<Record<string, string>>({
    resolver: zodResolver(konfigurasiSchema as never) as unknown as Resolver<Record<string, string>>,
    defaultValues: bobot,
  });

  return (
    <div className="grid max-w-3xl gap-6">
      <h1 className="text-2xl font-semibold tracking-tight">Skor dan Bobot</h1>
      <p className="rounded-lg bg-yellow-50 p-3 text-yellow-900">{DAMPAK}</p>

      <form
        noValidate
        onSubmit={handleSubmit(() => setTanya(() => () => simpanKonfigurasiAction(getValues())))}
        className="grid gap-3"
      >
        <h2 className="font-semibold">Bobot dan plafon</h2>
        <p className="text-muted-foreground">
          Nilai tiap variabel kompetensi = jumlah poin ÷ plafon × 100 (maksimal 100). Plafon 300 hanya contoh.
        </p>
        <div className="grid gap-3 sm:grid-cols-2">
          {Object.entries(ISIAN_KONFIGURASI).map(([name, label]) => (
            <Field key={name} id={name} label={label} error={errors[name]?.message as string | undefined}>
              <Input id={name} inputMode="decimal" className={inputClass} {...register(name)} />
            </Field>
          ))}
        </div>
        <Button size="lg" className="justify-self-start">
          Simpan bobot dan plafon
        </Button>
      </form>

      <section className="grid gap-3">
        <h2 className="font-semibold">Skor referensi</h2>
        <p className="text-muted-foreground">Skor 0-100. Kosongkan bila belum diberi skor (item tidak dihitung).</p>
        <div className="grid gap-4 sm:grid-cols-2">
          {(Object.keys(KELOMPOK_SKOR) as Kelompok[]).map((kelompok) => (
            <fieldset key={kelompok} className="grid content-start gap-1 kartu p-3">
              <legend className="px-1 font-medium">{KELOMPOK_SKOR[kelompok].label}</legend>
              {nilaiSkor.map((s, i) =>
                s.kelompok !== kelompok ? null : (
                  <label key={s.kunci} className="flex items-center justify-between gap-2">
                    {rapi(s.kunci)}
                    <Input
                      aria-label={`Skor ${KELOMPOK_SKOR[kelompok].label} ${rapi(s.kunci)}`}
                      inputMode="decimal"
                      className="h-11 w-24 sm:h-9"
                      value={s.skor}
                      onChange={(e) => setNilaiSkor((x) => x.map((y, j) => (j === i ? { ...y, skor: e.target.value } : y)))}
                    />
                  </label>
                ),
              )}
            </fieldset>
          ))}
        </div>
        <Button size="lg" className="justify-self-start" onClick={() => setTanya(() => () => simpanSkorAction(nilaiSkor))}>
          Simpan skor
        </Button>
      </section>

      <p className="text-muted-foreground">
        Ambang predikat: Cukup mulai {ambang.cukup}, Baik mulai {ambang.baik}, Sangat Baik mulai {ambang.sangatBaik}.
      </p>

      {tanya && (
        <Konfirmasi
          judul="Simpan perubahan?"
          pesan={DAMPAK}
          tombol="Simpan"
          tutup={() => setTanya(null)}
          lanjut={async () => {
            const hasil = await tanya();
            if (!hasil.ok) return void toast.error(Object.values(hasil.errors ?? {})[0] ?? hasil.pesan);
            toast.success("Konfigurasi tersimpan.");
            router.refresh();
          }}
        />
      )}
    </div>
  );
}

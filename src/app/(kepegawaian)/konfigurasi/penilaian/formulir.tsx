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
    <div className="grid max-w-6xl gap-4">
      <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">Skor dan Bobot</h1>
        <p className="text-muted-foreground">
          Ambang predikat: Cukup mulai {ambang.cukup}, Baik mulai {ambang.baik}, Sangat Baik mulai {ambang.sangatBaik}.
        </p>
      </div>
      <p className="rounded-lg bg-yellow-50 px-3 py-2 text-yellow-900">{DAMPAK}</p>

      <form
        noValidate
        onSubmit={handleSubmit(() => setTanya(() => () => simpanKonfigurasiAction(getValues())))}
        className="kartu grid gap-3 p-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-semibold">Bobot</h2>
            <p className="text-muted-foreground">
              Nilai tiap komponen = jumlah poin, tanpa batas, lalu dikali bobotnya. Hanya total akhir yang dibatasi 100.
            </p>
          </div>
          <Button size="lg">Simpan bobot</Button>
        </div>
        {[
          ["Bobot utama (jumlah 100)", ["bobotPendidikan", "bobotKompetensi", "bobotKinerja", "bobotKedisiplinan"]],
          ["Rincian bobot kompetensi (jumlah = bobot kompetensi)", ["bobotPelatihan", "bobotSertifikasi", "bobotPrestasi", "bobotOrganisasi"]],
        ].map(([judul, kunci]) => (
          <div key={judul as string}>
            <h3 className="mb-1 text-sm font-medium text-muted-foreground">{judul as string}</h3>
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              {(kunci as string[]).map((name) => (
                <Field key={name} id={name} label={ISIAN_KONFIGURASI[name as keyof typeof ISIAN_KONFIGURASI]} error={errors[name]?.message as string | undefined}>
                  <Input id={name} inputMode="decimal" className={inputClass} {...register(name)} />
                </Field>
              ))}
            </div>
          </div>
        ))}
      </form>

      <section className="kartu grid gap-3 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-semibold">Skor referensi</h2>
            <p className="text-muted-foreground">Skor 0-100. Kosongkan bila belum diberi skor (item tidak dihitung).</p>
          </div>
          <Button size="lg" onClick={() => setTanya(() => () => simpanSkorAction(nilaiSkor))}>
            Simpan skor
          </Button>
        </div>
        <div className="gap-3 [column-fill:balance] sm:columns-2 xl:columns-3">
          {(Object.keys(KELOMPOK_SKOR) as Kelompok[]).map((kelompok) => (
            <fieldset key={kelompok} className="mb-3 grid break-inside-avoid content-start gap-1 rounded-lg border p-3">
              <legend className="px-1 font-medium">{KELOMPOK_SKOR[kelompok].label}</legend>
              {nilaiSkor.map((s, i) =>
                s.kelompok !== kelompok ? null : (
                  <label key={s.kunci} className="flex items-center justify-between gap-2">
                    {rapi(s.kunci)}
                    <Input
                      aria-label={`Skor ${KELOMPOK_SKOR[kelompok].label} ${rapi(s.kunci)}`}
                      inputMode="decimal"
                      className="h-9 w-20"
                      value={s.skor}
                      onChange={(e) => setNilaiSkor((x) => x.map((y, j) => (j === i ? { ...y, skor: e.target.value } : y)))}
                    />
                  </label>
                ),
              )}
            </fieldset>
          ))}
        </div>
      </section>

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

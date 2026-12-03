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
import { ISIAN_BOBOT_SATPAM, KELOMPOK_SKOR_SATPAM, konfigSatpamSchema, LABEL_KUNCI_SATPAM, type KelompokSatpam } from "@/modules/satpam/konfigurasi-schema";
import { simpanKonfigSatpamAction, simpanSkorSatpamAction } from "@/modules/satpam/konfigurasi-actions";

type Skor = { kelompok: KelompokSatpam; kunci: string; skor: string };

const DAMPAK = "Perubahan langsung memengaruhi nilai semua periode satpam. Pengaturan ini terpisah dari tendik.";

export function FormKonfigSatpam({ bobot, skor, ambang }: { bobot: Record<string, string>; skor: Skor[]; ambang: { cukup: number; baik: number; sangatBaik: number } }) {
  const router = useRouter();
  const [nilaiSkor, setNilaiSkor] = useState(skor);
  const [tanya, setTanya] = useState<null | (() => Promise<Hasil<void>>)>(null);
  const {
    register,
    handleSubmit,
    getValues,
    formState: { errors },
  } = useForm<Record<string, string>>({
    resolver: zodResolver(konfigSatpamSchema as never) as unknown as Resolver<Record<string, string>>,
    defaultValues: bobot,
  });
  const kolom = (names: (keyof typeof ISIAN_BOBOT_SATPAM)[]) =>
    names.map((name) => (
      <Field key={name} id={name} label={ISIAN_BOBOT_SATPAM[name]} error={errors[name]?.message as string | undefined}>
        <Input id={name} inputMode="decimal" className={inputClass} {...register(name)} />
      </Field>
    ));

  return (
    <div className="grid max-w-6xl gap-4">
      <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">Skor dan Bobot Satpam</h1>
        <p className="text-muted-foreground">
          Ambang predikat (dari pengaturan tendik): Cukup mulai {ambang.cukup}, Baik mulai {ambang.baik}, Sangat Baik mulai {ambang.sangatBaik}.
        </p>
      </div>
      <p className="rounded-lg bg-yellow-50 px-3 py-2 text-yellow-900">{DAMPAK}</p>

      <form noValidate onSubmit={handleSubmit(() => setTanya(() => () => simpanKonfigSatpamAction(getValues())))} className="kartu grid gap-3 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-semibold">Bobot</h2>
            <p className="text-muted-foreground">Bobot Kompetensi = jumlah lima komponen kompetensi di bawah. Seluruhnya harus berjumlah 100.</p>
          </div>
          <Button size="lg">Simpan bobot</Button>
        </div>
        <div>
          <h3 className="mb-1 text-sm font-medium text-muted-foreground">Bobot utama</h3>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{kolom(["bobotPendidikan", "bobotKinerja", "bobotKedisiplinan"])}</div>
        </div>
        <div>
          <h3 className="mb-1 text-sm font-medium text-muted-foreground">Rincian bobot kompetensi</h3>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">{kolom(["bobotTesFisik", "bobotBelaDiri", "bobotDriver", "bobotAzan", "bobotKelistrikan"])}</div>
        </div>
      </form>

      <section className="kartu grid gap-3 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-semibold">Skor referensi</h2>
            <p className="text-muted-foreground">Skor 0-100. Kosongkan bila belum diberi skor.</p>
          </div>
          <Button size="lg" onClick={() => setTanya(() => () => simpanSkorSatpamAction(nilaiSkor))}>
            Simpan skor
          </Button>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          {(Object.keys(KELOMPOK_SKOR_SATPAM) as KelompokSatpam[]).map((kelompok) => (
            <fieldset key={kelompok} className="grid content-start gap-1 rounded-lg border p-3">
              <legend className="px-1 font-medium">{KELOMPOK_SKOR_SATPAM[kelompok].label}</legend>
              {nilaiSkor.map((s, i) =>
                s.kelompok !== kelompok ? null : (
                  <label key={s.kunci} className="flex items-center justify-between gap-2">
                    {LABEL_KUNCI_SATPAM[s.kunci] ?? s.kunci}
                    <Input
                      aria-label={`Skor ${KELOMPOK_SKOR_SATPAM[kelompok].label} ${LABEL_KUNCI_SATPAM[s.kunci] ?? s.kunci}`}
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

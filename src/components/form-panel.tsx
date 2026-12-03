"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useForm, type FieldValues, type Resolver } from "react-hook-form";
import { toast } from "sonner";
import type { z } from "zod";
import { Field, inputClass } from "@/components/field";
import { InputTanggal } from "@/components/input-tanggal";
import { PilihanCari } from "@/components/pilihan-cari";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import type { Hasil } from "@/lib/hasil";

export type Isian = {
  name: string;
  label: string;
  placeholder?: string;
  options?: { value: string; label: string }[];
  saran?: string[];
  readOnly?: boolean;
  tanggal?: boolean;
  bolehBaru?: boolean;
};

type Props<T> = {
  judul: string;
  keterangan?: string;
  isian: Isian[];
  schema: z.ZodType<unknown, FieldValues>;
  awal: Record<string, string>;
  simpan: (nilai: Record<string, string>) => Promise<Hasil<T>>;
  berhasil?: (data: T) => void;
  tutup: () => void;
};

/** Panel samping untuk tambah/ubah. Dipasang hanya saat dibuka, jadi nilai awal selalu segar. */
export function FormPanel<T>({ judul, keterangan, isian, schema, awal, simpan, berhasil, tutup }: Props<T>) {
  const router = useRouter();
  const {
    register,
    handleSubmit,
    getValues,
    watch,
    setValue,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<Record<string, string>>({
    resolver: zodResolver(schema as never) as unknown as Resolver<Record<string, string>>,
    defaultValues: awal,
  });

  const kirim = handleSubmit(async () => {
    // Server mem-parse ulang, jadi kirim nilai mentah (bukan hasil transform di browser).
    const hasil = await simpan(getValues());
    if (!hasil.ok) {
      for (const [k, v] of Object.entries(hasil.errors ?? {})) setError(k, { message: v }, { shouldFocus: true });
      toast.error(hasil.pesan);
      return;
    }
    toast.success("Data tersimpan.");
    router.refresh();
    tutup();
    berhasil?.(hasil.data);
  });

  return (
    <Dialog open onOpenChange={(o) => !o && tutup()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{judul}</DialogTitle>
          <DialogDescription>{keterangan ?? "Klik kolom tanggal untuk memilih dari kalender."}</DialogDescription>
        </DialogHeader>
        <form onSubmit={kirim} noValidate className="grid gap-4">
          {isian.map((f) => {
            const error = errors[f.name]?.message as string | undefined;
            const props = {
              id: f.name,
              "aria-invalid": !!error,
              "aria-describedby": error ? `${f.name}-galat` : undefined,
              ...register(f.name),
            };
            return (
              <Field key={f.name} id={f.name} label={f.label} error={error}>
                {f.options ? (
                  <PilihanCari label={f.label} opsi={f.options} bolehBaru={f.bolehBaru} {...props} />
                ) : f.tanggal ? (
                  <InputTanggal id={f.name} aria-invalid={!!error} value={watch(f.name) ?? ""} onChange={(v) => setValue(f.name, v, { shouldDirty: true })} />
                ) : (
                  <>
                    <Input className={inputClass} placeholder={f.placeholder} readOnly={f.readOnly} list={f.saran?.length ? `${f.name}-saran` : undefined} {...props} />
                    {!!f.saran?.length && (
                      <datalist id={`${f.name}-saran`}>
                        {f.saran.map((s) => <option key={s} value={s} />)}
                      </datalist>
                    )}
                  </>
                )}
              </Field>
            );
          })}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" size="lg" onClick={tutup}>
              Batal
            </Button>
            <Button type="submit" size="lg" disabled={isSubmitting}>
              {isSubmitting ? "Menyimpan..." : "Simpan"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

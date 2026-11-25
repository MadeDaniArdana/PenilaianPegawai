"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useForm, type FieldValues, type Resolver } from "react-hook-form";
import { toast } from "sonner";
import type { z } from "zod";
import { Field, inputClass, selectClass } from "@/components/field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import type { Hasil } from "@/lib/hasil";

export type Isian = {
  name: string;
  label: string;
  placeholder?: string;
  options?: { value: string; label: string }[];
  readOnly?: boolean;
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
    <Sheet open onOpenChange={(o) => !o && tutup()}>
      <SheetContent className="w-full overflow-y-auto sm:max-w-md">
        <SheetHeader>
          <SheetTitle>{judul}</SheetTitle>
          <SheetDescription>{keterangan ?? "Tanggal ditulis dd/mm/yyyy."}</SheetDescription>
        </SheetHeader>
        <form onSubmit={kirim} noValidate className="grid gap-4 px-4 pb-4">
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
                  <select className={selectClass} {...props}>
                    <option value="">Pilih...</option>
                    {f.options.map((o) => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                ) : (
                  <Input className={inputClass} placeholder={f.placeholder} readOnly={f.readOnly} {...props} />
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
      </SheetContent>
    </Sheet>
  );
}

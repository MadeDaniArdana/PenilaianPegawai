"use client";

import Link from "next/link";
import { useActionState } from "react";
import { Field, inputClass } from "@/components/field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { gantiSandiAction, keluarAction } from "@/modules/akun/actions";
import { MIN_SANDI } from "@/modules/akun/schema";

const ISIAN = [
  { name: "lama", label: "Kata sandi saat ini", auto: "current-password" },
  { name: "baru", label: `Kata sandi baru (minimal ${MIN_SANDI} karakter)`, auto: "new-password" },
  { name: "ulang", label: "Ulangi kata sandi baru", auto: "new-password" },
];

export function Formulir({ wajib }: { wajib: boolean }) {
  const [state, action, proses] = useActionState(gantiSandiAction, {});
  return (
    <main className="mx-auto grid min-h-screen w-full max-w-md content-center p-4">
      <div className="kartu grid gap-4 p-6">
      <h1 className="text-2xl font-semibold tracking-tight">Ganti Kata Sandi</h1>
      {wajib && <p>Ini login pertama Anda. Ganti kata sandi awal sebelum melanjutkan.</p>}
      <form action={action} className="grid gap-4">
        {ISIAN.map((f) => (
          <Field key={f.name} id={f.name} label={f.label} error={state.errors?.[f.name]}>
            <Input id={f.name} name={f.name} type="password" autoComplete={f.auto} minLength={f.name === "lama" ? undefined : MIN_SANDI} required className={inputClass} />
          </Field>
        ))}
        {state.pesan && (
          <p role="alert" className="text-destructive">
            {state.pesan}
          </p>
        )}
        <Button size="lg" className="h-11" disabled={proses}>
          Simpan kata sandi
        </Button>
      </form>
      {wajib ? (
        <form action={keluarAction} className="grid">
          <Button variant="ghost" size="lg">
            Keluar
          </Button>
        </form>
      ) : (
        <Button asChild variant="ghost" size="lg">
          <Link href="/">Kembali</Link>
        </Button>
      )}
      </div>
    </main>
  );
}

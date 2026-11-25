"use client";

import { useActionState } from "react";
import { Field, inputClass } from "@/components/field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { masukAction } from "@/modules/akun/actions";

export default function Login() {
  const [state, action, proses] = useActionState(masukAction, {});
  return (
    <main className="grid min-h-screen lg:grid-cols-2">
      <section className="hidden content-center gap-4 bg-linear-to-br from-sidebar to-primary p-12 text-white lg:grid">
        <span aria-hidden className="grid size-14 place-items-center rounded-2xl bg-white text-lg font-bold text-primary">
          UTI
        </span>
        <p className="max-w-md text-3xl font-semibold tracking-tight">
          Penilaian kinerja tenaga kependidikan dalam satu tempat.
        </p>
        <p className="max-w-md text-blue-100">Rekam jejak, validasi bukti, dan hasil penilaian tiap semester.</p>
      </section>
      <div className="grid w-full max-w-md content-center gap-6 justify-self-center p-4">
        <div className="text-center">
          <h1 className="text-2xl font-semibold tracking-tight">Penilaian Kinerja Pegawai</h1>
          <p className="text-muted-foreground">Universitas Teknokrat Indonesia</p>
        </div>
        <form action={action} className="kartu grid gap-4 p-6">
          <Field id="identitas" label="NIK atau Email">
            <Input id="identitas" name="identitas" autoComplete="username" autoCapitalize="none" spellCheck={false} required defaultValue={state.identitas} className={inputClass} />
            <p className="text-xs text-muted-foreground">Pegawai memakai NIK. Kepegawaian memakai email.</p>
          </Field>
          <Field id="password" label="Kata sandi">
            <Input id="password" name="password" type="password" autoComplete="current-password" required className={inputClass} />
          </Field>
          {state.pesan && (
            <p role="alert" className="rounded-lg bg-red-50 p-2 text-red-900">
              {state.pesan}
            </p>
          )}
          <Button size="lg" className="h-11" disabled={proses}>
            {proses ? "Memeriksa..." : "Masuk"}
          </Button>
        </form>
        <p className="text-center text-muted-foreground">Lupa kata sandi? Hubungi Kepegawaian.</p>
      </div>
    </main>
  );
}

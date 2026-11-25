"use client";

import { useActionState } from "react";
import { Field, inputClass } from "@/components/field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { masukAction } from "@/modules/akun/actions";

export default function Login() {
  const [state, action, proses] = useActionState(masukAction, {});
  return (
    <main className="mx-auto grid min-h-screen w-full max-w-sm content-center gap-6 p-4">
      <div className="text-center">
        <h1 className="text-xl font-semibold">Penilaian Kinerja Pegawai</h1>
        <p className="text-muted-foreground">Universitas Teknokrat Indonesia</p>
      </div>
      <form action={action} className="grid gap-4">
        <Field id="email" label="Email">
          <Input id="email" name="email" type="email" autoComplete="username" required defaultValue={state.email} className={inputClass} />
        </Field>
        <Field id="password" label="Kata sandi">
          <Input id="password" name="password" type="password" autoComplete="current-password" required className={inputClass} />
        </Field>
        {state.pesan && (
          <p role="alert" className="text-destructive">
            {state.pesan}
          </p>
        )}
        <Button size="lg" className="h-11" disabled={proses}>
          {proses ? "Memeriksa..." : "Masuk"}
        </Button>
        <p className="text-center text-muted-foreground">Lupa kata sandi? Hubungi Kepegawaian.</p>
      </form>
    </main>
  );
}

"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { AuthError } from "next-auth";
import { z } from "zod";
import { signIn, signOut } from "@/lib/auth";
import { catatGagal, hapusGagal, terkunci } from "@/lib/batas-login";
import { jalankan } from "@/lib/hasil";
import { requireRole, requireSesi } from "@/lib/rbac";
import { gantiSandiSchema } from "./schema";
import { gantiSandi, resetSandiPegawai } from "./service";

export type StateForm = { email?: string; pesan?: string; errors?: Record<string, string> };

export async function masukAction(_: StateForm, form: FormData): Promise<StateForm> {
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const password = String(form.get("password") ?? "");
  const kunci = `${email}|${(await headers()).get("x-forwarded-for") ?? "-"}`;
  if (terkunci(kunci)) return { email, pesan: "Terlalu banyak percobaan. Coba lagi dalam 15 menit." };

  try {
    await signIn("credentials", { email, password, redirect: false });
  } catch (e) {
    if (!(e instanceof AuthError)) throw e;
    // Selain kredensial salah (mis. database mati) jangan disamarkan sebagai sandi salah.
    if (e.type !== "CredentialsSignin") {
      console.error("Login gagal karena galat server:", e.cause?.err ?? e);
      return { email, pesan: "Server sedang bermasalah. Coba lagi atau hubungi Kepegawaian." };
    }
    catatGagal(kunci);
    return { email, pesan: "Email atau kata sandi salah." };
  }
  hapusGagal(kunci);
  redirect("/");
}

export async function keluarAction() {
  await signOut({ redirect: false });
  redirect("/login");
}

export async function gantiSandiAction(_: StateForm, form: FormData): Promise<StateForm> {
  const sesi = await requireSesi();
  const hasil = await jalankan(async () => {
    const v = gantiSandiSchema.parse(Object.fromEntries(form));
    await gantiSandi(sesi.userId, v.lama, v.baru);
    // Sidik sandi berubah, jadi terbitkan sesi baru.
    await signIn("credentials", { email: sesi.email, password: v.baru, redirect: false });
  });
  if (!hasil.ok) return { pesan: hasil.pesan, errors: hasil.errors };
  redirect("/");
}

export async function resetSandiAction(pegawaiId: string) {
  const sesi = await requireRole("KEPEGAWAIAN");
  return jalankan(() => resetSandiPegawai(z.uuid().parse(pegawaiId), sesi.userId));
}

"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { jalankan } from "@/lib/hasil";
import { requireRole } from "@/lib/rbac";
import { konfigurasiSchema, skorSchema } from "./schema";
import { simpanKonfigurasi, simpanSkor, tutupPeriode } from "./service";

async function ubah<T>(fn: (aktorId: string) => Promise<T>) {
  const sesi = await requireRole("KEPEGAWAIAN");
  const hasil = await jalankan(() => fn(sesi.userId));
  if (hasil.ok) revalidatePath("/", "layout");
  return hasil;
}

export async function tutupPeriodeAction(periodeId: string) {
  return ubah((aktor) => tutupPeriode(z.uuid().parse(periodeId), aktor));
}

export async function simpanKonfigurasiAction(input: Record<string, string>) {
  return ubah((aktor) => simpanKonfigurasi(konfigurasiSchema.parse(input), aktor));
}

export async function simpanSkorAction(input: { kelompok: string; kunci: string; skor: string }[]) {
  return ubah((aktor) => simpanSkor(skorSchema.parse(input), aktor));
}

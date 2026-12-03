"use server";

import { revalidatePath } from "next/cache";
import { jalankan } from "@/lib/hasil";
import { requireRole } from "@/lib/rbac";
import { konfigSatpamSchema, skorSatpamSchema } from "./konfigurasi-schema";
import { simpanKonfigSatpam, simpanSkorSatpam } from "./konfigurasi-service";

export async function simpanKonfigSatpamAction(input: Record<string, string>) {
  const sesi = await requireRole("KEPEGAWAIAN");
  const hasil = await jalankan(() => simpanKonfigSatpam(konfigSatpamSchema.parse(input), sesi.userId));
  if (hasil.ok) revalidatePath("/satpam", "layout");
  return hasil;
}

export async function simpanSkorSatpamAction(input: { kelompok: string; kunci: string; skor: string }[]) {
  const sesi = await requireRole("KEPEGAWAIAN");
  const hasil = await jalankan(() => simpanSkorSatpam(skorSatpamSchema.parse(input), sesi.userId));
  if (hasil.ok) revalidatePath("/satpam", "layout");
  return hasil;
}

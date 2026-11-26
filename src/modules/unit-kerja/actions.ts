"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { jalankan } from "@/lib/hasil";
import { requireRole } from "@/lib/rbac";
import { unitKerjaSchema, type UnitKerjaInput } from "./schema";
import { hapusUnit, simpanUnit } from "./service";

export async function simpanUnitAction(id: string | null, input: UnitKerjaInput) {
  const sesi = await requireRole("KEPEGAWAIAN");
  const hasil = await jalankan(() =>
    simpanUnit(id ? z.uuid().parse(id) : null, unitKerjaSchema.parse(input), sesi.userId),
  );
  if (hasil.ok) revalidatePath("/konfigurasi/unit-kerja");
  return hasil;
}

export async function hapusUnitAction(id: string) {
  const sesi = await requireRole("KEPEGAWAIAN");
  const hasil = await jalankan(() => hapusUnit(z.uuid().parse(id), sesi.userId));
  if (hasil.ok) revalidatePath("/konfigurasi/unit-kerja");
  return hasil;
}

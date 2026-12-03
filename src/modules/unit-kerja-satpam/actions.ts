"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { jalankan } from "@/lib/hasil";
import { requireRole } from "@/lib/rbac";
import { unitSatpamSchema, type UnitSatpamInput } from "./schema";
import { hapusUnitSatpam, simpanUnitSatpam } from "./service";

export async function simpanUnitSatpamAction(id: string | null, input: UnitSatpamInput) {
  const sesi = await requireRole("KEPEGAWAIAN");
  const hasil = await jalankan(() => simpanUnitSatpam(id ? z.uuid().parse(id) : null, unitSatpamSchema.parse(input), sesi.userId));
  if (hasil.ok) revalidatePath("/satpam", "layout");
  return hasil;
}

export async function hapusUnitSatpamAction(id: string) {
  const sesi = await requireRole("KEPEGAWAIAN");
  const hasil = await jalankan(() => hapusUnitSatpam(z.uuid().parse(id), sesi.userId));
  if (hasil.ok) revalidatePath("/satpam", "layout");
  return hasil;
}

"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { jalankan } from "@/lib/hasil";
import { requireRole } from "@/lib/rbac";
import { kedisiplinanSchema } from "@/modules/kedisiplinan/schema";
import { sinkronPresensi } from "@/modules/kedisiplinan/service";
import { kinerjaSchema } from "@/modules/kinerja/schema";
import { simpanKedisiplinanSatpam, simpanKinerjaSatpam } from "./nilai-tambahan";

export async function simpanKinerjaSatpamAction(periodeId: string, satpamId: string, input: { ketercapaianProgja: string; kuesioner: string }) {
  const sesi = await requireRole("KEPEGAWAIAN");
  const hasil = await jalankan(() => simpanKinerjaSatpam(z.uuid().parse(periodeId), z.uuid().parse(satpamId), kinerjaSchema.parse(input), sesi.userId));
  if (hasil.ok) revalidatePath("/satpam", "layout");
  return hasil;
}

export async function simpanKedisiplinanSatpamAction(
  periodeId: string,
  satpamId: string,
  input: { hariKerja: string; hadirTepatWaktu: string; terlambat: string; tidakHadir: string },
) {
  const sesi = await requireRole("KEPEGAWAIAN");
  const hasil = await jalankan(() => simpanKedisiplinanSatpam(z.uuid().parse(periodeId), z.uuid().parse(satpamId), kedisiplinanSchema.parse(input), sesi.userId));
  if (hasil.ok) revalidatePath("/satpam", "layout");
  return hasil;
}

export async function sinkronPresensiSatpamAction(periodeId: string) {
  const sesi = await requireRole("KEPEGAWAIAN");
  const hasil = await jalankan(() => sinkronPresensi(z.uuid().parse(periodeId), sesi.userId, "satpam"));
  if (hasil.ok) revalidatePath("/satpam", "layout");
  return hasil;
}

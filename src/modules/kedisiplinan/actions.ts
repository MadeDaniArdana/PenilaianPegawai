"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { jalankan } from "@/lib/hasil";
import { requireRole } from "@/lib/rbac";
import { kedisiplinanSchema } from "./schema";
import { simpanKedisiplinan, sinkronPresensi } from "./service";

export async function simpanKedisiplinanAction(
  periodeId: string,
  pegawaiId: string,
  input: { hariKerja: string; hadirTepatWaktu: string; terlambat: string; tidakHadir: string },
) {
  const sesi = await requireRole("KEPEGAWAIAN");
  const hasil = await jalankan(() => simpanKedisiplinan(z.uuid().parse(periodeId), z.uuid().parse(pegawaiId), kedisiplinanSchema.parse(input), sesi.userId));
  if (hasil.ok) revalidatePath("/kedisiplinan");
  return hasil;
}

export async function sinkronPresensiAction(periodeId: string) {
  const sesi = await requireRole("KEPEGAWAIAN");
  const hasil = await jalankan(() => sinkronPresensi(z.uuid().parse(periodeId), sesi.userId));
  if (hasil.ok) revalidatePath("/kedisiplinan");
  return hasil;
}

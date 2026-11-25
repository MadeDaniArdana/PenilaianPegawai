"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { jalankan } from "@/lib/hasil";
import { requireRole } from "@/lib/rbac";
import { kinerjaSchema } from "./schema";
import { simpanKinerja } from "./service";

export async function simpanKinerjaAction(
  periodeId: string,
  pegawaiId: string,
  input: { ketercapaianProgja: string; kuesioner: string },
) {
  const sesi = await requireRole("KEPEGAWAIAN");
  const hasil = await jalankan(() =>
    simpanKinerja(z.uuid().parse(periodeId), z.uuid().parse(pegawaiId), kinerjaSchema.parse(input), sesi.userId),
  );
  if (hasil.ok) revalidatePath("/penilaian");
  return hasil;
}

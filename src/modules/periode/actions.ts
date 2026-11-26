"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { jalankan } from "@/lib/hasil";
import { requireRole } from "@/lib/rbac";
import { periodeSchema, type PeriodeInput } from "./schema";
import { aktifkanPeriode, buatPeriode, hapusPeriode, ubahPeriode } from "./service";

async function ubahData(fn: (aktorId: string) => Promise<unknown>) {
  const sesi = await requireRole("KEPEGAWAIAN");
  const hasil = await jalankan(async () => void (await fn(sesi.userId)));
  if (hasil.ok) revalidatePath("/", "layout"); // header menampilkan periode aktif
  return hasil;
}

export async function simpanPeriodeAction(id: string | null, input: PeriodeInput) {
  return ubahData((aktor) => {
    const data = periodeSchema.parse(input);
    return id ? ubahPeriode(z.uuid().parse(id), data, aktor) : buatPeriode(data, aktor);
  });
}

export async function aktifkanPeriodeAction(id: string) {
  return ubahData((aktor) => aktifkanPeriode(z.uuid().parse(id), aktor));
}

export async function hapusPeriodeAction(id: string) {
  return ubahData((aktor) => hapusPeriode(z.uuid().parse(id), aktor));
}

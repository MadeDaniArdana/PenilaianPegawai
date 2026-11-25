"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { GalatBisnis, jalankan } from "@/lib/hasil";
import { requireRole } from "@/lib/rbac";
import { bacaImpor, MAKS_BYTE_IMPOR, simpanImpor } from "./impor";
import { pegawaiSchema, STATUS, type PegawaiInput } from "./schema";
import { hapusPegawai, tambahPegawai, ubahPegawai, ubahStatus } from "./service";

const uuid = z.uuid();

async function ubahData<T>(fn: (aktorId: string) => Promise<T>) {
  const sesi = await requireRole("KEPEGAWAIAN");
  const hasil = await jalankan(() => fn(sesi.userId));
  if (hasil.ok) revalidatePath("/pegawai");
  return hasil;
}

export async function tambahPegawaiAction(input: PegawaiInput) {
  return ubahData((aktor) => tambahPegawai(pegawaiSchema.parse(input), aktor));
}

export async function ubahPegawaiAction(id: string, input: PegawaiInput) {
  return ubahData((aktor) => ubahPegawai(uuid.parse(id), pegawaiSchema.parse(input), aktor));
}

export async function ubahStatusAction(id: string, status: string) {
  return ubahData((aktor) => ubahStatus(uuid.parse(id), z.enum(STATUS).parse(status), aktor));
}

export async function hapusPegawaiAction(id: string) {
  return ubahData((aktor) => hapusPegawai(uuid.parse(id), aktor));
}

async function isiBerkas(form: FormData) {
  const f = form.get("berkas");
  if (!(f instanceof File) || f.size === 0) throw new GalatBisnis("Pilih berkas Excel terlebih dahulu.");
  if (f.size > MAKS_BYTE_IMPOR) throw new GalatBisnis("Ukuran berkas melebihi batas 5 MB.");
  return f.arrayBuffer();
}

export async function pratinjauImporAction(form: FormData) {
  await requireRole("KEPEGAWAIAN");
  return jalankan(async () => {
    const baris = await bacaImpor(await isiBerkas(form));
    return baris.map(({ baris: n, isi, galat }) => ({ baris: n, isi, galat }));
  });
}

export async function simpanImporAction(form: FormData) {
  return ubahData(async (aktor) => simpanImpor(await isiBerkas(form), aktor));
}

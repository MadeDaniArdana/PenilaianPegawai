"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { GalatBisnis, jalankan } from "@/lib/hasil";
import { requireRole } from "@/lib/rbac";
import { hapusTtd, MAKS_BYTE_TTD, simpanTtd, ubahJudul } from "./service";

export async function simpanTtdAction(pegawaiId: string, form: FormData) {
  const sesi = await requireRole("KEPEGAWAIAN");
  return jalankan(async () => {
    const berkas = form.get("gambar");
    if (!(berkas instanceof File) || !berkas.size) throw new GalatBisnis("Pilih gambar tanda tangan.");
    if (berkas.size > MAKS_BYTE_TTD) throw new GalatBisnis("Gambar tanda tangan maksimal 1 MB.");
    await simpanTtd(z.uuid().parse(pegawaiId), Buffer.from(await berkas.arrayBuffer()), sesi.userId);
    revalidatePath("/konfigurasi/tanda-tangan");
  });
}

export async function ubahJudulAction(kunci: string, form: FormData) {
  const sesi = await requireRole("KEPEGAWAIAN");
  return jalankan(async () => {
    await ubahJudul(z.string().parse(kunci), z.string().parse(form.get("jabatan")), sesi.userId);
    revalidatePath("/konfigurasi/tanda-tangan");
  });
}

export async function hapusTtdAction(pegawaiId: string) {
  const sesi = await requireRole("KEPEGAWAIAN");
  return jalankan(async () => {
    await hapusTtd(z.uuid().parse(pegawaiId), sesi.userId);
    revalidatePath("/konfigurasi/tanda-tangan");
  });
}

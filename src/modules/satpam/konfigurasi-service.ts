import type { z } from "zod";
import { catatAudit } from "@/lib/audit";
import { db } from "@/lib/db";
import type { konfigSatpamSchema, skorSatpamSchema } from "./konfigurasi-schema";

/** Konfigurasi lama dipertahankan (nonaktif) sebagai riwayat. Bobot kompetensi = jumlah lima komponen. */
export async function simpanKonfigSatpam(d: z.output<typeof konfigSatpamSchema>, aktorId: string) {
  const bobotKompetensi = Math.round((d.bobotTesFisik + d.bobotBelaDiri + d.bobotDriver + d.bobotAzan + d.bobotKelistrikan) * 100) / 100;
  await db.$transaction(async (tx) => {
    const lama = await tx.konfigurasiSatpam.findFirst({ where: { aktif: true } });
    if (lama) await tx.konfigurasiSatpam.update({ where: { id: lama.id }, data: { aktif: false } });
    const baru = await tx.konfigurasiSatpam.create({ data: { ...d, bobotKompetensi } });
    await catatAudit(tx, { aktorId, aksi: "KONFIGURASI_SATPAM_UBAH", entitas: "konfigurasi_satpam", entitasId: baru.id, sebelum: lama, sesudah: baru });
  });
}

export async function simpanSkorSatpam(daftar: z.output<typeof skorSatpamSchema>, aktorId: string) {
  await db.$transaction(async (tx) => {
    for (const s of daftar) {
      const where = { kelompok_kunci: { kelompok: s.kelompok, kunci: s.kunci } };
      const lama = await tx.skorSatpam.findUnique({ where });
      if ((lama?.skor.toNumber() ?? null) === s.skor) continue;
      const baru =
        s.skor === null
          ? null
          : await tx.skorSatpam.upsert({ where, create: { kelompok: s.kelompok, kunci: s.kunci, skor: s.skor }, update: { skor: s.skor } });
      if (s.skor === null && lama) await tx.skorSatpam.delete({ where });
      await catatAudit(tx, { aktorId, aksi: "SKOR_SATPAM_UBAH", entitas: "skor_satpam", entitasId: `${s.kelompok}/${s.kunci}`, sebelum: lama, sesudah: baru });
    }
  });
}

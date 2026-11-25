import type { z } from "zod";
import { catatAudit } from "@/lib/audit";
import { db } from "@/lib/db";
import { GalatBisnis } from "@/lib/hasil";
import { hitungPeriode, muatKonfigurasi } from "./hitung";
import type { konfigurasiSchema, skorSchema } from "./schema";

/**
 * Hitung sekali, simpan hasil + salinan konfigurasi, kunci periode: semuanya satu transaksi.
 * Serializable agar validasi atau input kinerja yang berjalan bersamaan tidak ikut setengah-setengah.
 */
export async function tutupPeriode(periodeId: string, aktorId: string) {
  return db.$transaction(
    async (tx) => {
      const periode = await tx.periode.findUnique({ where: { id: periodeId } });
      if (!periode) throw new GalatBisnis("Periode tidak ditemukan.");
      if (periode.ditutup) throw new GalatBisnis("Periode ini sudah ditutup.");
      if (!periode.aktif) throw new GalatBisnis("Hanya periode aktif yang dapat ditutup.");

      const konfigurasi = await muatKonfigurasi(tx);
      const rows = await hitungPeriode(tx, periode, konfigurasi);
      if (rows.length === 0) throw new GalatBisnis("Tidak ada pegawai aktif untuk dinilai.");
      const belum = rows.filter((r) => !r.kinerja).map((r) => r.nama);
      if (belum.length) {
        throw new GalatBisnis(`Nilai kinerja belum diinput untuk ${belum.length} pegawai: ${belum.join("; ")}.`);
      }

      const snapshot = JSON.parse(JSON.stringify(konfigurasi));
      await tx.hasilPenilaian.createMany({
        data: rows.map(({ nama: _nama, unitKerjaId: _unit, kinerja: _kinerja, ...r }) => ({
          ...r,
          periodeId,
          konfigurasiSnapshot: snapshot,
        })),
      });
      await tx.periode.update({ where: { id: periodeId }, data: { ditutup: true, aktif: false, ditutupPada: new Date() } });
      const rerata = Math.round((rows.reduce((a, r) => a + r.total, 0) / rows.length) * 100) / 100;
      await catatAudit(tx, {
        aktorId,
        aksi: "PERIODE_TUTUP",
        entitas: "periode",
        entitasId: periodeId,
        sesudah: { jumlahPegawai: rows.length, rerata, konfigurasi: snapshot },
      });
      return { jumlah: rows.length, rerata };
    },
    { isolationLevel: "Serializable", timeout: 60_000 },
  );
}

/** Konfigurasi lama dipertahankan (nonaktif) sebagai riwayat. */
export async function simpanKonfigurasi(d: z.output<typeof konfigurasiSchema>, aktorId: string) {
  await db.$transaction(async (tx) => {
    const lama = await tx.konfigurasiPenilaian.findFirstOrThrow({ where: { aktif: true } });
    await tx.konfigurasiPenilaian.update({ where: { id: lama.id }, data: { aktif: false } });
    const baru = await tx.konfigurasiPenilaian.create({
      data: {
        ...d,
        ambangCukup: lama.ambangCukup,
        ambangBaik: lama.ambangBaik,
        ambangSangatBaik: lama.ambangSangatBaik,
      },
    });
    await catatAudit(tx, {
      aktorId,
      aksi: "KONFIGURASI_UBAH",
      entitas: "konfigurasi_penilaian",
      entitasId: baru.id,
      sebelum: lama,
      sesudah: baru,
    });
  });
}

export async function simpanSkor(daftar: z.output<typeof skorSchema>, aktorId: string) {
  await db.$transaction(async (tx) => {
    for (const s of daftar) {
      const where = { kelompok_kunci: { kelompok: s.kelompok, kunci: s.kunci } };
      const lama = await tx.skorReferensi.findUnique({ where });
      if ((lama?.skor.toNumber() ?? null) === s.skor) continue;
      const baru =
        s.skor === null
          ? null
          : await tx.skorReferensi.upsert({
              where,
              create: { kelompok: s.kelompok, kunci: s.kunci, skor: s.skor },
              update: { skor: s.skor },
            });
      if (s.skor === null && lama) await tx.skorReferensi.delete({ where });
      await catatAudit(tx, {
        aktorId,
        aksi: "SKOR_UBAH",
        entitas: "skor_referensi",
        entitasId: `${s.kelompok}/${s.kunci}`,
        sebelum: lama,
        sesudah: baru,
      });
    }
  });
}

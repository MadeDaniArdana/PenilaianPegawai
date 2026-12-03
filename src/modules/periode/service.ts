import { catatAudit } from "@/lib/audit";
import { db, type Tx } from "@/lib/db";
import { GalatBisnis } from "@/lib/hasil";
import { LABEL_SEMESTER, type PeriodeData } from "./schema";

async function ambilTerbuka(tx: Tx, id: string) {
  const p = await tx.periode.findUnique({ where: { id } });
  if (!p) throw new GalatBisnis("Periode tidak ditemukan.");
  if (p.ditutup) throw new GalatBisnis("Periode yang sudah ditutup tidak dapat diubah.");
  return p;
}

async function pastikanBelumAda(tx: Tx, d: PeriodeData, kecualiId?: string) {
  const ada = await tx.periode.findFirst({
    where: { tahunAkademik: d.tahunAkademik, semester: d.semester, id: kecualiId ? { not: kecualiId } : undefined },
  });
  if (ada) throw new GalatBisnis("Periode dengan tahun akademik dan semester ini sudah ada.");
  const tindih = await tx.periode.findFirst({
    where: { semester: { not: "GANJIL_GENAP" }, mulai: { lte: d.selesai }, selesai: { gte: d.mulai }, id: kecualiId ? { not: kecualiId } : undefined },
  });
  if (tindih) {
    throw new GalatBisnis(`Tanggalnya tumpang tindih dengan periode ${tindih.tahunAkademik} ${LABEL_SEMESTER[tindih.semester]}.`);
  }
}

/** Satu tahun akademik = Ganjil + Genap + Ganjil/Genap (rentang keduanya). Dibuat atau disesuaikan otomatis. */
async function selaraskanTahunan(tx: Tx, tahunAkademik: string, aktorId: string) {
  const [ganjil, genap, tahunan] = await Promise.all(
    (["GANJIL", "GENAP", "GANJIL_GENAP"] as const).map((semester) =>
      tx.periode.findUnique({ where: { tahunAkademik_semester: { tahunAkademik, semester } } }),
    ),
  );
  if (!ganjil || !genap) return;
  const rentang = {
    mulai: ganjil.mulai < genap.mulai ? ganjil.mulai : genap.mulai,
    selesai: ganjil.selesai > genap.selesai ? ganjil.selesai : genap.selesai,
  };
  if (!tahunan) {
    const p = await tx.periode.create({ data: { tahunAkademik, semester: "GANJIL_GENAP", ...rentang } });
    await catatAudit(tx, { aktorId, aksi: "PERIODE_BUAT", entitas: "periode", entitasId: p.id, sesudah: p });
  } else if (!tahunan.ditutup) {
    await tx.periode.update({ where: { id: tahunan.id }, data: rentang });
  }
}

export async function buatPeriode(d: PeriodeData, aktorId: string) {
  return db.$transaction(async (tx) => {
    await pastikanBelumAda(tx, d);
    const p = await tx.periode.create({ data: d });
    await catatAudit(tx, { aktorId, aksi: "PERIODE_BUAT", entitas: "periode", entitasId: p.id, sesudah: p });
    await selaraskanTahunan(tx, p.tahunAkademik, aktorId);
    return p;
  });
}

export async function ubahPeriode(id: string, d: PeriodeData, aktorId: string) {
  await db.$transaction(async (tx) => {
    const sebelum = await ambilTerbuka(tx, id);
    if (sebelum.semester === "GANJIL_GENAP") {
      throw new GalatBisnis("Periode Ganjil/Genap diatur otomatis dari periode Ganjil dan Genap.");
    }
    await pastikanBelumAda(tx, d, id);
    const sesudah = await tx.periode.update({ where: { id }, data: d });
    await selaraskanTahunan(tx, d.tahunAkademik, aktorId);
    await catatAudit(tx, { aktorId, aksi: "PERIODE_UBAH", entitas: "periode", entitasId: id, sebelum, sesudah });
  });
}

/** Hanya satu periode aktif (dijaga juga oleh partial unique index). */
export async function aktifkanPeriode(id: string, aktorId: string) {
  await db.$transaction(async (tx) => {
    const target = await ambilTerbuka(tx, id);
    if (target.semester === "GANJIL_GENAP") throw new GalatBisnis("Periode Ganjil/Genap tidak diaktifkan; nilainya rata-rata Ganjil dan Genap.");
    const sebelum = await tx.periode.findFirst({ where: { aktif: true } });
    await tx.periode.updateMany({ where: { aktif: true }, data: { aktif: false } });
    await tx.periode.update({ where: { id }, data: { aktif: true } });
    await catatAudit(tx, {
      aktorId,
      aksi: "PERIODE_AKTIFKAN",
      entitas: "periode",
      entitasId: id,
      sebelum: { periodeAktif: sebelum?.id ?? null },
      sesudah: { periodeAktif: id },
    });
  });
}

/** Hanya periode yang belum ditutup dan belum berisi apa pun. */
export async function hapusPeriode(id: string, aktorId: string) {
  await db.$transaction(
    async (tx) => {
      const sebelum = await ambilTerbuka(tx, id);
      if (sebelum.semester === "GANJIL_GENAP") throw new GalatBisnis("Periode Ganjil/Genap ikut terhapus bila Ganjil atau Genap dihapus.");
      const where = { periodeId: id };
      const kinerja = await tx.kinerja.count({ where });
      if (kinerja) throw new GalatBisnis(`Periode ini sudah berisi nilai kinerja ${kinerja} pegawai, jadi tidak bisa dihapus.`);
      const satpam = await tx.nilaiSatpam.count({ where });
      if (satpam) throw new GalatBisnis(`Periode ini sudah berisi nilai ${satpam} satpam, jadi tidak bisa dihapus.`);
      const disiplin = (await tx.kedisiplinan.count({ where })) + (await tx.kinerjaSatpam.count({ where })) + (await tx.kedisiplinanSatpam.count({ where }));
      if (disiplin) throw new GalatBisnis("Periode ini sudah berisi data kinerja atau kedisiplinan, jadi tidak bisa dihapus.");
      if ((await tx.kesenjangan.count({ where })) || (await tx.rencanaPengembangan.count({ where }))) {
        throw new GalatBisnis("Periode ini sudah berisi data, jadi tidak bisa dihapus.");
      }
      await tx.periode.delete({ where: { id } });
      // Tanpa Ganjil atau Genap, periode Ganjil/Genap tahun itu tidak punya dasar lagi.
      const tahunan = await tx.periode.findUnique({
        where: { tahunAkademik_semester: { tahunAkademik: sebelum.tahunAkademik, semester: "GANJIL_GENAP" } },
      });
      if (tahunan && !tahunan.ditutup) await tx.periode.delete({ where: { id: tahunan.id } });
      await catatAudit(tx, { aktorId, aksi: "PERIODE_HAPUS", entitas: "periode", entitasId: id, sebelum });
    },
    { isolationLevel: "Serializable" },
  );
}

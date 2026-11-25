import { catatAudit } from "@/lib/audit";
import { db } from "@/lib/db";
import { GalatBisnis } from "@/lib/hasil";
import { buatSandiAwal, cocokSandi, hashSandi } from "@/lib/password";

export async function gantiSandi(userId: string, lama: string, baru: string) {
  const user = await db.user.findUniqueOrThrow({ where: { id: userId } });
  if (!(await cocokSandi(user.passwordHash, lama))) {
    throw new GalatBisnis("Kata sandi saat ini salah.", { lama: "Kata sandi saat ini salah." });
  }
  const passwordHash = await hashSandi(baru);
  await db.$transaction(async (tx) => {
    await tx.user.update({ where: { id: userId }, data: { passwordHash, wajibGantiSandi: false } });
    await catatAudit(tx, { aktorId: userId, aksi: "AKUN_GANTI_SANDI", entitas: "pengguna", entitasId: userId });
  });
}

/** Reset manual oleh Kepegawaian (FR-03). Mengembalikan sandi sementara, hanya ditampilkan sekali. */
export async function resetSandiPegawai(pegawaiId: string, aktorId: string) {
  const user = await db.user.findFirst({ where: { pegawaiId, pegawai: { dihapusPada: null } }, include: { pegawai: true } });
  if (!user?.pegawai) throw new GalatBisnis("Akun pegawai tidak ditemukan.");
  const sandi = buatSandiAwal();
  const passwordHash = await hashSandi(sandi);
  await db.$transaction(async (tx) => {
    await tx.user.update({ where: { id: user.id }, data: { passwordHash, wajibGantiSandi: true } });
    await catatAudit(tx, { aktorId, aksi: "AKUN_RESET_SANDI", entitas: "pengguna", entitasId: user.id });
  });
  return { nik: user.pegawai.nik, sandi };
}

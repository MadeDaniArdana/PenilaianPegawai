import { catatAudit } from "@/lib/audit";
import { db, type Tx } from "@/lib/db";
import { GalatBisnis } from "@/lib/hasil";
import { buatSandiAwal, hashSandi } from "@/lib/password";
import { hariIni } from "@/lib/tanggal";
import type { StatusPegawai } from "@/generated/prisma/enums";
import type { PegawaiData } from "./schema";

/** Termasuk pegawai yang sudah di-soft-delete, karena constraint unik tetap berlaku atas mereka. */
async function pastikanUnik(tx: Tx, d: { nik?: string; nitk: string | null; email: string | null }, kecualiId?: string) {
  const lain = kecualiId ? { id: { not: kecualiId } } : {};
  const sebut = (p: { nama: string; dihapusPada: Date | null }) => p.nama + (p.dihapusPada ? " (sudah dihapus)" : "");
  const errors: Record<string, string> = {};

  for (const [kolom, label] of [["nik", "NIK"], ["nitk", "NITK"], ["email", "Email"]] as const) {
    const nilai = d[kolom];
    if (!nilai) continue;
    const p = await tx.pegawai.findFirst({ where: { [kolom]: nilai, ...lain } });
    if (p) errors[kolom] = `${label} ini sudah dipakai oleh ${sebut(p)}.`;
    // Login memakai NIK untuk pegawai dan satpam, jadi NIK tidak boleh kembar di antara keduanya.
    else if (kolom === "nik" && !kecualiId && (await tx.satpam.findUnique({ where: { nik: nilai } }))) {
      errors.nik = "NIK ini sudah dipakai satpam.";
    }
  }
  if (!errors.email && d.email) {
    const u = await tx.user.findUnique({ where: { email: d.email } });
    if (u && (!kecualiId || u.pegawaiId !== kecualiId)) errors.email = "Email ini sudah dipakai akun lain.";
  }
  const pesan = Object.values(errors)[0];
  if (pesan) throw new GalatBisnis(pesan, errors);
}

async function ambil(tx: Tx, id: string) {
  const p = await tx.pegawai.findFirst({ where: { id, dihapusPada: null } });
  if (!p) throw new GalatBisnis("Data pegawai tidak ditemukan.");
  return p;
}

/** Simpan pegawai + akun di dalam transaksi yang diberikan (dipakai tambah manual dan impor). */
export async function simpanPegawaiBaru(tx: Tx, d: PegawaiData, passwordHash: string, aktorId: string) {
  await pastikanUnik(tx, d);
  const p = await tx.pegawai.create({
    data: {
      ...d,
      tanggalResign: d.status === "RESIGN" ? hariIni() : null,
      user: { create: { email: d.email, passwordHash, peran: "PEGAWAI", aktif: d.status === "AKTIF" } },
    },
  });
  await catatAudit(tx, { aktorId, aksi: "PEGAWAI_TAMBAH", entitas: "pegawai", entitasId: p.id, sesudah: p });
  return p;
}

export async function tambahPegawai(d: PegawaiData, aktorId: string) {
  const sandi = buatSandiAwal();
  const passwordHash = await hashSandi(sandi);
  const p = await db.$transaction((tx) => simpanPegawaiBaru(tx, d, passwordHash, aktorId));
  return { id: p.id, nik: p.nik, sandi };
}

/** NIK tidak pernah berubah; status diubah lewat ubahStatus agar akun ikut disesuaikan. */
export async function ubahPegawai(id: string, d: PegawaiData, aktorId: string) {
  await db.$transaction(async (tx) => {
    const sebelum = await ambil(tx, id);
    if (d.nik !== sebelum.nik) throw new GalatBisnis("NIK tidak dapat diubah.", { nik: "NIK tidak dapat diubah." });
    await pastikanUnik(tx, { nitk: d.nitk, email: d.email }, id);
    const sesudah = await tx.pegawai.update({ where: { id }, data: { ...d, status: undefined } });
    if (sebelum.email !== d.email) await tx.user.updateMany({ where: { pegawaiId: id }, data: { email: d.email } });
    await catatAudit(tx, { aktorId, aksi: "PEGAWAI_UBAH", entitas: "pegawai", entitasId: id, sebelum, sesudah });
    if (d.status !== sebelum.status) await terapkanStatus(tx, id, sebelum.status, d.status, aktorId);
  });
}

async function terapkanStatus(tx: Tx, id: string, lama: StatusPegawai, status: StatusPegawai, aktorId: string) {
  const tanggalResign = status === "RESIGN" ? hariIni() : null;
  await tx.pegawai.update({ where: { id }, data: { status, tanggalResign } });
  await tx.user.updateMany({ where: { pegawaiId: id }, data: { aktif: status === "AKTIF" } });
  await catatAudit(tx, {
    aktorId,
    aksi: "PEGAWAI_UBAH_STATUS",
    entitas: "pegawai",
    entitasId: id,
    sebelum: { status: lama },
    sesudah: { status, tanggalResign },
  });
}

export async function ubahStatus(id: string, status: StatusPegawai, aktorId: string) {
  await db.$transaction(async (tx) => {
    const p = await ambil(tx, id);
    if (p.status !== status) await terapkanStatus(tx, id, p.status, status, aktorId);
  });
}

export async function hapusPegawai(id: string, aktorId: string) {
  await db.$transaction(async (tx) => {
    const sebelum = await ambil(tx, id);
    const sesudah = await tx.pegawai.update({ where: { id }, data: { dihapusPada: new Date() } });
    await tx.user.updateMany({ where: { pegawaiId: id }, data: { aktif: false } });
    await catatAudit(tx, { aktorId, aksi: "PEGAWAI_HAPUS", entitas: "pegawai", entitasId: id, sebelum, sesudah });
  });
}

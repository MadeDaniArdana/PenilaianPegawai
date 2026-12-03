import "server-only";
import { notFound, redirect } from "next/navigation";
import { cache } from "react";
import { auth, sidikSandi } from "@/lib/auth";
import { db } from "@/lib/db";
import type { Peran } from "@/generated/prisma/enums";

export type Sesi = {
  userId: string;
  /** Pengenal login: NIK untuk pegawai, email untuk Kepegawaian. */
  login: string;
  nama: string;
  peran: Peran;
  pegawaiId: string | null;
  /** Terisi untuk akun satpam. */
  satpamId: string | null;
  wajibGantiSandi: boolean;
};

/**
 * Selalu dicek ulang ke database, jadi akun yang dinonaktifkan langsung kehilangan akses.
 * `cache`: layout dan halaman dalam satu render memakai hasil yang sama (satu query, bukan dua);
 * permintaan berikutnya tetap mengecek ulang.
 */
export const sesiSekarang = cache(async function sesiSekarang(): Promise<Sesi | null> {
  const s = (await auth()) as { uid?: string; sidik?: string } | null;
  if (!s?.uid) return null;
  const u = await db.user.findUnique({ where: { id: s.uid }, include: { pegawai: true, satpam: true } });
  if (!u || !u.aktif || u.pegawai?.dihapusPada || u.satpam?.dihapusPada || sidikSandi(u.passwordHash) !== s.sidik) return null;
  return {
    userId: u.id,
    login: u.pegawai?.nik ?? u.satpam?.nik ?? u.email ?? "",
    nama: u.pegawai?.nama ?? u.satpam?.nama ?? "Kepegawaian",
    peran: u.peran,
    pegawaiId: u.pegawaiId,
    satpamId: u.satpamId,
    wajibGantiSandi: u.wajibGantiSandi,
  };
});

/** Hanya untuk halaman ganti kata sandi; selain itu pakai requireRole. */
export async function requireSesi(): Promise<Sesi> {
  return (await sesiSekarang()) ?? redirect("/login");
}

/** Wajib di setiap halaman, Server Action, dan route handler. Peran salah -> 404. */
export async function requireRole(...peran: Peran[]): Promise<Sesi> {
  const sesi = await requireSesi();
  if (sesi.wajibGantiSandi) redirect("/ganti-sandi");
  if (!peran.includes(sesi.peran)) notFound();
  return sesi;
}

/** pegawaiId SELALU dari sesi, tidak pernah dari URL atau form. */
export async function requirePegawai(): Promise<Sesi & { pegawaiId: string }> {
  const sesi = await requireRole("PEGAWAI");
  if (!sesi.pegawaiId) notFound();
  return { ...sesi, pegawaiId: sesi.pegawaiId };
}

/** satpamId SELALU dari sesi, tidak pernah dari URL atau form. */
export async function requireSatpam(): Promise<Sesi & { satpamId: string }> {
  const sesi = await requireRole("SATPAM");
  if (!sesi.satpamId) notFound();
  return { ...sesi, satpamId: sesi.satpamId };
}

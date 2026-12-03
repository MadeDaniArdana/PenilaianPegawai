import { jabatanLengkap } from "@/lib/jabatan";
import { db } from "@/lib/db";
import type { Prisma } from "@/generated/prisma/client";
import { formatTanggal, hariIni, masaKerja, usia } from "@/lib/tanggal";
import type { Filter } from "./schema";

export const PER_HALAMAN = 25;

/** Dipakai daftar dan (Fase 4) ekspor, supaya filternya sama persis. */
export function wherePegawai(f: Filter): Prisma.PegawaiWhereInput {
  return {
    dihapusPada: null,
    status: f.status,
    unitKerjaId: f.unit,
    jabatan: f.jabatan || undefined,
    unitKerja: f.jenis ? { jenis: f.jenis } : undefined,
    OR: f.q
      ? [{ nama: { contains: f.q, mode: "insensitive" } }, { nik: { contains: f.q, mode: "insensitive" } }]
      : undefined,
  };
}

export async function daftarPegawai(f: Filter) {
  const where = wherePegawai(f);
  const orderBy: Prisma.PegawaiOrderByWithRelationInput =
    f.sort === "unit" ? { unitKerja: { nama: f.arah } } : { [f.sort]: f.arah };
  const [total, rows] = await Promise.all([
    db.pegawai.count({ where }),
    db.pegawai.findMany({
      where,
      orderBy: [orderBy, { id: "asc" }],
      include: { unitKerja: true },
      skip: (f.hal - 1) * f.per,
      take: f.per,
    }),
  ]);
  const sekarang = hariIni();
  return {
    total,
    rows: rows.map((p) => ({
      id: p.id,
      nik: p.nik,
      nitk: p.nitk ?? "",
      nama: p.nama,
      jabatan: p.jabatan,
      jabatanTampil: jabatanLengkap(p.jabatan, p.unitKerja.nama),
      unitKerjaId: p.unitKerjaId,
      tanggalLahir: p.tanggalLahir ? formatTanggal(p.tanggalLahir) : "",
      usia: p.tanggalLahir ? `${usia(p.tanggalLahir, sekarang)} tahun` : "-",
      mulaiKerja: formatTanggal(p.mulaiKerja),
      masaKerja: masaKerja(p.mulaiKerja, sekarang),
      email: p.email ?? "",
      telepon: p.telepon ?? "",
      keterangan: p.keterangan ?? "",
      status: p.status,
    })),
  };
}

export type BarisPegawai = Awaited<ReturnType<typeof daftarPegawai>>["rows"][number];

export async function daftarJabatan() {
  const rows = await db.pegawai.findMany({
    where: { dihapusPada: null },
    distinct: ["jabatan"],
    select: { jabatan: true },
    orderBy: { jabatan: "asc" },
  });
  return rows.map((r) => r.jabatan);
}

export const jumlahPegawaiAktif = () => db.pegawai.count({ where: { status: "AKTIF", dihapusPada: null } });

/** pegawaiId harus berasal dari sesi (requirePegawai). */
export const profilPegawai = (pegawaiId: string) =>
  db.pegawai.findFirst({ where: { id: pegawaiId, dihapusPada: null }, include: { unitKerja: true } });

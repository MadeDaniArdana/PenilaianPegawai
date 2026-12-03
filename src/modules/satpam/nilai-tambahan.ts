// Kinerja dan Kedisiplinan satpam: sama dengan pegawai, tersimpan di tabel terpisah.
import { z } from "zod";
import { catatAudit } from "@/lib/audit";
import { db } from "@/lib/db";
import { GalatBisnis } from "@/lib/hasil";
import { nilaiKedisiplinan } from "@/lib/scoring/engine";
import { periodeTerbuka } from "@/modules/kedisiplinan/service";
import type { kedisiplinanSchema } from "@/modules/kedisiplinan/schema";
import type { kinerjaSchema } from "@/modules/kinerja/schema";
import { satpamAktif } from "./queries";

const teks = (n?: { toNumber(): number }) => (n ? String(n.toNumber()).replace(".", ",") : "");

async function pastikanSatpam(satpamId: string) {
  const s = await db.satpam.findFirst({ where: { id: satpamId, status: "AKTIF", dihapusPada: null } });
  if (!s) throw new GalatBisnis("Satpam tidak aktif atau tidak ditemukan.");
}

export async function simpanKinerjaSatpam(periodeId: string, satpamId: string, d: z.output<typeof kinerjaSchema>, aktorId: string) {
  await periodeTerbuka(periodeId);
  await pastikanSatpam(satpamId);
  await db.$transaction(async (tx) => {
    const kunci = { satpamId_periodeId: { satpamId, periodeId } };
    const sebelum = await tx.kinerjaSatpam.findUnique({ where: kunci });
    const sesudah = await tx.kinerjaSatpam.upsert({
      where: kunci,
      create: { satpamId, periodeId, ...d, diinputOlehId: aktorId },
      update: { ...d, diinputOlehId: aktorId },
    });
    await catatAudit(tx, { aktorId, aksi: "KINERJA_SATPAM_SIMPAN", entitas: "kinerja_satpam", entitasId: sesudah.id, sebelum, sesudah });
  });
}

export async function simpanKedisiplinanSatpam(periodeId: string, satpamId: string, d: z.output<typeof kedisiplinanSchema>, aktorId: string) {
  await periodeTerbuka(periodeId);
  await pastikanSatpam(satpamId);
  await db.$transaction(async (tx) => {
    const kunci = { satpamId_periodeId: { satpamId, periodeId } };
    const sebelum = await tx.kedisiplinanSatpam.findUnique({ where: kunci });
    const sesudah = await tx.kedisiplinanSatpam.upsert({
      where: kunci,
      create: { satpamId, periodeId, ...d, sumber: "MANUAL" },
      update: { ...d, sumber: "MANUAL" },
    });
    await catatAudit(tx, { aktorId, aksi: "KEDISIPLINAN_SATPAM_SIMPAN", entitas: "kedisiplinan_satpam", entitasId: sesudah.id, sebelum, sesudah });
  });
}

export async function daftarKinerjaSatpam(periodeId: string) {
  const [satpam, kinerja] = await Promise.all([satpamAktif(), db.kinerjaSatpam.findMany({ where: { periodeId } })]);
  return satpam.map((s) => {
    const k = kinerja.find((x) => x.satpamId === s.id);
    return { pegawaiId: s.id, nama: s.nama, jabatan: s.jabatan === "PJ_WILAYAH" ? "PJ Wilayah" : "Anggota", ketercapaianProgja: teks(k?.ketercapaianProgja), kuesioner: teks(k?.kuesioner) };
  });
}

export async function daftarKedisiplinanSatpam(periodeId: string) {
  const [satpam, disiplin] = await Promise.all([satpamAktif(), db.kedisiplinanSatpam.findMany({ where: { periodeId } })]);
  return satpam.map((s) => {
    const d = disiplin.find((x) => x.satpamId === s.id);
    return {
      pegawaiId: s.id, nama: s.nama, jabatan: "", unitKerja: s.tim.replace("_", " "), ada: !!d,
      hariKerja: d ? String(d.hariKerja) : "", hadirTepatWaktu: d ? String(d.hadirTepatWaktu) : "",
      terlambat: d ? String(d.terlambat) : "", tidakHadir: d ? String(d.tidakHadir) : "",
      nilai: d ? nilaiKedisiplinan(d.hadirTepatWaktu, d.hariKerja) : 0, sumber: d?.sumber ?? "",
    };
  });
}

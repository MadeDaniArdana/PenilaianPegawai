import { cache } from "react";
import { db } from "@/lib/db";
import { jabatanLengkap } from "@/lib/jabatan";
import { formatTanggal, hariIni } from "@/lib/tanggal";
import { delegasi, type Item } from "./delegasi";
import { DAFTAR_JENIS, defJenis } from "./jenis";
import type { DefJenis } from "./tipe";

const BERKAS = { select: { id: true, namaAsli: true, mime: true, ukuran: true } };
const sertakan = (def: DefJenis) => ({
  pegawai: { select: { nama: true, jabatan: true, unitKerja: { select: { nama: true } } } },
  berkas: BERKAS,
  ...(def.slug === "pendidikan" ? { berkasTranskrip: BERKAS } : {}),
});

type ItemLengkap = Item & {
  pegawai: { nama: string; jabatan: string; unitKerja: { nama: string } };
  berkas: { id: string; namaAsli: string; mime: string; ukuran: number } | null;
  berkasTranskrip?: { id: string; namaAsli: string; mime: string; ukuran: number } | null;
};

/** Bentuk yang aman dikirim ke browser: nilai isian sebagai teks. */
function keBaris(def: DefJenis, item: ItemLengkap) {
  const nilai = Object.fromEntries(
    def.isian.map((f) => {
      const v = item[f.name];
      return [f.name, v instanceof Date ? formatTanggal(v) : String(v ?? "")];
    }),
  );
  return {
    id: item.id,
    slug: def.slug,
    pegawaiId: item.pegawaiId,
    pegawai: item.pegawai.nama,
    unit: item.pegawai.unitKerja.nama,
    jabatan: jabatanLengkap(item.pegawai.jabatan, item.pegawai.unitKerja.nama),
    status: item.status,
    catatan: item.catatanValidasi,
    diajukan: item.diajukanPada ? formatTanggal(hariIni(item.diajukanPada)) : null,
    waktuAjukan: item.diajukanPada?.getTime() ?? 0,
    versi: item.updatedAt.toISOString(),
    berkas: item.berkas,
    berkasTranskrip: item.berkasTranskrip ?? null,
    nilai,
  };
}

export type BarisRekam = ReturnType<typeof keBaris>;

async function ambilBaris(def: DefJenis, arg: Record<string, unknown>) {
  const items = (await delegasi(db, def).findMany({ include: sertakan(def), ...arg })) as ItemLengkap[];
  return items.map((i) => keBaris(def, i));
}

/** pegawaiId harus berasal dari sesi (requirePegawai). */
export function rekamMilik(slug: string, pegawaiId: string) {
  return ambilBaris(defJenis(slug), { where: { pegawaiId }, orderBy: { createdAt: "desc" } });
}

export const PER_HALAMAN_REKAM = 25;

/** Semua baris (tanpa paginasi) untuk ekspor. */
export function rekamEkspor(def: DefJenis, f: FilterRekam) {
  return ambilBaris(def, { where: whereRekam(def, f), orderBy: [{ pegawai: { nama: "asc" } }, { pegawaiId: "asc" }, { createdAt: "asc" }, { id: "asc" }] });
}

export type FilterRekam = {
  q?: string;
  status?: string;
  unit?: string;
  jenisUnit?: string;
  kategori?: string;
  level?: string;
  jenisPelatihan?: string;
  /** Rentang periode terpilih (khusus pelatihan). */
  rentang?: { mulai: Date; selesai: Date };
};

/** Satu pembangun filter untuk daftar dan ekspor, supaya hasilnya sama. */
export function whereRekam(def: DefJenis, f: FilterRekam) {
  const kolomJudul = def.slug === "pendidikan" ? "jurusan" : "nama";
  const pelatihan = def.slug === "pelatihan";
  return {
    pegawai: { dihapusPada: null, unitKerjaId: f.unit, unitKerja: f.jenisUnit ? { jenis: f.jenisUnit } : undefined },
    status: f.status,
    ...(pelatihan
      ? {
          kategori: f.kategori,
          jenis: f.jenisPelatihan ? { contains: f.jenisPelatihan, mode: "insensitive" } : undefined,
          tanggalMulai: f.rentang ? { gte: f.rentang.mulai, lte: f.rentang.selesai } : undefined,
        }
      : {}),
    ...(pelatihan || def.slug === "prestasi" ? { level: f.level } : {}),
    ...(f.q
      ? {
          OR: [
            { [kolomJudul]: { contains: f.q, mode: "insensitive" } },
            { pegawai: { nama: { contains: f.q, mode: "insensitive" } } },
          ],
        }
      : {}),
  };
}

export async function rekamSemua(slug: string, f: FilterRekam, hal: number, per = PER_HALAMAN_REKAM) {
  const def = defJenis(slug);
  const where = whereRekam(def, f);
  const [total, rows] = await Promise.all([
    delegasi(db, def).count({ where }),
    ambilBaris(def, {
      where,
      orderBy: [{ createdAt: "desc" }, { id: "asc" }],
      skip: (hal - 1) * per,
      take: per,
    }),
  ]);
  return { total, rows };
}

const MENUNGGU = { status: "MENUNGGU" as const, pegawai: { dihapusPada: null } };

export async function antreanValidasi() {
  // ponytail: 200 teratas per jenis cukup untuk puluhan pegawai; paginasi bila antrean membengkak.
  const semua = await Promise.all(
    DAFTAR_JENIS.map((d) => ambilBaris(d, { where: MENUNGGU, orderBy: { diajukanPada: "desc" }, take: 200 })),
  );
  return semua.flat().sort((a, b) => b.waktuAjukan - a.waktuAjukan);
}

/** Dipakai header (layout) dan Beranda dalam render yang sama: `cache` membuatnya dihitung sekali. */
export const jumlahMenunggu = cache(async () => {
  const n = await Promise.all(DAFTAR_JENIS.map((d) => delegasi(db, d).count({ where: MENUNGGU })));
  return n.reduce((a, b) => a + b, 0);
});

export async function ringkasanRekam(pegawaiId: string) {
  return Promise.all(
    DAFTAR_JENIS.map(async (d) => {
      const rows = await rekamMilik(d.slug, pegawaiId);
      return { slug: d.slug, label: d.label, rows };
    }),
  );
}

export const pegawaiBelumMengisi = () =>
  db.pegawai.count({
    where: {
      status: "AKTIF",
      dihapusPada: null,
      pendidikan: { none: {} },
      pelatihan: { none: {} },
      prestasi: { none: {} },
      organisasi: { none: {} },
    },
  });

export async function pilihanPeserta() {
  const rows = await db.pegawai.findMany({
    where: { dihapusPada: null, status: "AKTIF" },
    select: { id: true, nama: true, nik: true, unitKerja: { select: { nama: true } } },
    orderBy: { nama: "asc" },
  });
  return rows.map((p) => ({ id: p.id, label: `${p.nama} (${p.nik}, ${p.unitKerja.nama})` }));
}

/** Pemilik berkas = pegawai yang itemnya merujuk berkas itu. */
export async function berkasMilik(berkasId: string, pegawaiId: string) {
  const n = await Promise.all(DAFTAR_JENIS.map((d) => delegasi(db, d).count({ where: { berkasId, pegawaiId } })));
  if (n.some((x) => x > 0)) return true;
  return (await db.pendidikan.count({ where: { berkasTranskripId: berkasId, pegawaiId } })) > 0;
}

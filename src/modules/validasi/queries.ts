import { db } from "@/lib/db";
import { formatTanggal, hariIni } from "@/lib/tanggal";
import { delegasi, type Item } from "./delegasi";
import { DAFTAR_JENIS, defJenis } from "./jenis";
import type { DefJenis } from "./tipe";

const SERTAKAN = {
  pegawai: { select: { nama: true, jabatan: true, unitKerja: { select: { nama: true } } } },
  berkas: { select: { id: true, namaAsli: true, mime: true, ukuran: true } },
};

type ItemLengkap = Item & {
  pegawai: { nama: string; jabatan: string; unitKerja: { nama: string } };
  berkas: { id: string; namaAsli: string; mime: string; ukuran: number } | null;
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
    pegawai: item.pegawai.nama,
    jabatan: item.pegawai.jabatan,
    unit: item.pegawai.unitKerja.nama,
    status: item.status,
    catatan: item.catatanValidasi,
    diajukan: item.diajukanPada ? formatTanggal(hariIni(item.diajukanPada)) : null,
    waktuAjukan: item.diajukanPada?.getTime() ?? 0,
    versi: item.updatedAt.toISOString(),
    berkas: item.berkas,
    nilai,
  };
}

export type BarisRekam = ReturnType<typeof keBaris>;

async function ambilBaris(def: DefJenis, arg: Record<string, unknown>) {
  const items = (await delegasi(db, def).findMany({ include: SERTAKAN, ...arg })) as ItemLengkap[];
  return items.map((i) => keBaris(def, i));
}

/** pegawaiId harus berasal dari sesi (requirePegawai). */
export function rekamMilik(slug: string, pegawaiId: string) {
  return ambilBaris(defJenis(slug), { where: { pegawaiId }, orderBy: { createdAt: "desc" } });
}

export const PER_HALAMAN_REKAM = 25;

export type FilterRekam = { q?: string; status?: string; unit?: string; kategori?: string; level?: string; hal: number };

export async function rekamSemua(slug: string, f: FilterRekam) {
  const def = defJenis(slug);
  const kolomJudul = def.slug === "pendidikan" ? "jurusan" : "nama";
  const where = {
    pegawai: { dihapusPada: null, unitKerjaId: f.unit },
    status: f.status,
    ...(def.slug === "pelatihan" ? { kategori: f.kategori } : {}),
    ...(def.slug === "pelatihan" || def.slug === "prestasi" ? { level: f.level } : {}),
    ...(f.q
      ? {
          OR: [
            { [kolomJudul]: { contains: f.q, mode: "insensitive" } },
            { pegawai: { nama: { contains: f.q, mode: "insensitive" } } },
          ],
        }
      : {}),
  };
  const [total, rows] = await Promise.all([
    delegasi(db, def).count({ where }),
    ambilBaris(def, {
      where,
      orderBy: [{ createdAt: "desc" }, { id: "asc" }],
      skip: (f.hal - 1) * PER_HALAMAN_REKAM,
      take: PER_HALAMAN_REKAM,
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

export async function jumlahMenunggu() {
  const n = await Promise.all(DAFTAR_JENIS.map((d) => delegasi(db, d).count({ where: MENUNGGU })));
  return n.reduce((a, b) => a + b, 0);
}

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
  return n.some((x) => x > 0);
}

import { db } from "@/lib/db";
import { nilaiKedisiplinan, tingkat } from "@/lib/scoring/engine";
import { muatKonfigSatpam } from "./konfigurasi";
import { formatTanggal, hariIni, masaKerja } from "@/lib/tanggal";
import type { StatusPegawai } from "@/generated/prisma/enums";
import { hitungNilaiSatpam, LABEL_KOMPETENSI, NAMA_TIM, PREDIKAT, type Fisik, type MasukanNilai } from "./skor";

export type FilterSatpam = { q?: string; tim?: string; status?: string };

const TIM = ["TIM_A", "TIM_B", "TIM_C", "TIM_D"] as const;
const STATUS = ["AKTIF", "NONAKTIF", "RESIGN"] as const;
const dalam = <T extends string>(daftar: readonly T[], v?: string) => daftar.find((x) => x === v);

/** Daftar Data Satpam. Jumlah satpam kecil (puluhan), jadi tanpa paginasi. */
export async function daftarSatpam(f: FilterSatpam = {}) {
  const q = f.q?.trim();
  const rows = await db.satpam.findMany({
    include: { unitKerja: true },
    where: {
      dihapusPada: null,
      tim: dalam(TIM, f.tim),
      status: dalam(STATUS, f.status),
      OR: q ? [{ nama: { contains: q, mode: "insensitive" } }, { nik: { contains: q, mode: "insensitive" } }] : undefined,
    },
    orderBy: [{ tim: "asc" }, { jabatan: "asc" }, { nama: "asc" }],
  });
  const sekarang = hariIni();
  return rows.map((s) => ({
    id: s.id,
    nik: s.nik,
    nama: s.nama,
    jabatan: s.jabatan,
    tim: s.tim,
    unitKerjaId: s.unitKerjaId ?? "",
    unitKerja: s.unitKerja?.nama ?? "",
    mulaiKerja: formatTanggal(s.mulaiKerja),
    masaKerja: masaKerja(s.mulaiKerja, sekarang),
    email: s.email,
    telepon: s.telepon ?? "",
    status: s.status as StatusPegawai,
  }));
}
export type BarisSatpam = Awaited<ReturnType<typeof daftarSatpam>>[number];

export const satpamAktif = () =>
  db.satpam.findMany({ include: { unitKerja: true }, where: { dihapusPada: null, status: "AKTIF" }, orderBy: [{ tim: "asc" }, { jabatan: "asc" }, { nama: "asc" }] });

const angkaDb = (v: { toNumber(): number } | null) => (v ? v.toNumber() : null);
const dua = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

/**
 * Satpam aktif beserta nilainya pada satu periode (`ada` = sudah ada data nilai yang diinput).
 * Total memakai bobot yang sama dengan tendik: Pendidikan + Kompetensi + Kinerja + Kedisiplinan.
 * Yang membedakan hanya Kompetensi: rata-rata lima komponen (Tes Fisik, Bela Diri, Driver, Azan, Kelistrikan).
 */
export async function nilaiSatpamPeriode(periodeId: string, satpamId?: string) {
  const [semua, nilai, cfg, periode, pendidikan, kinerja, disiplin] = await Promise.all([
    satpamAktif(),
    db.nilaiSatpam.findMany({ where: { periodeId } }),
    muatKonfigSatpam(db),
    db.periode.findUniqueOrThrow({ where: { id: periodeId } }),
    db.pendidikanSatpam.findMany({ where: { status: "DITERIMA" }, select: { satpamId: true, jenjang: true, tahunLulus: true } }),
    db.kinerjaSatpam.findMany({ where: { periodeId } }),
    db.kedisiplinanSatpam.findMany({ where: { periodeId } }),
  ]);
  const batas = cfg.ambang;
  const bobot = cfg.bobot;
  const satpam = satpamId ? semua.filter((s) => s.id === satpamId) : semua;
  const milik = new Map(nilai.map((n) => [n.satpamId, n]));
  const tahunAkhir = periode.selesai.getUTCFullYear();
  return satpam.map((s) => {
    const n = milik.get(s.id);
    const fisikMentah: Fisik = {
      lari20m: angkaDb(n?.lari20m ?? null), wallSit: angkaDb(n?.wallSit ?? null), illinois: angkaDb(n?.illinois ?? null),
      pushUp: n?.pushUp ?? null, sitUp: n?.sitUp ?? null, bleep: angkaDb(n?.bleep ?? null),
    };
    const masukan: MasukanNilai = {
      ...fisikMentah,
      sabuk: n?.sabuk ?? null,
      driver: n?.driver ?? false,
      adzan: n?.adzan ?? false,
      kelistrikan: n?.kelistrikan ?? false,
    };
    const h = hitungNilaiSatpam(masukan, { bobot: cfg.bobot, skorSabuk: cfg.skor.belaDiri });
    // Pendidikan: satu jenjang diverifikasi dengan skor tertinggi (skor referensi yang sama dengan tendik).
    const nilaiPendidikan = Math.max(
      0,
      ...pendidikan.filter((p) => p.satpamId === s.id && p.tahunLulus <= tahunAkhir).map((p) => cfg.skor.pendidikan[p.jenjang] ?? 0),
    );
    const k = kinerja.find((x) => x.satpamId === s.id);
    const nilaiKinerja = k ? (k.ketercapaianProgja.toNumber() + k.kuesioner.toNumber()) / 2 : 0;
    const d = disiplin.find((x) => x.satpamId === s.id);
    const nilaiDisiplin = d ? nilaiKedisiplinan(d.hadirTepatWaktu, d.hariKerja) : 0;
    const pendidikanBobot = dua((nilaiPendidikan * bobot.pendidikan) / 100);
    const kompetensiBobot = dua((h.total * bobot.kompetensi) / 100);
    const kinerjaBobot = dua((nilaiKinerja * bobot.kinerja) / 100);
    const kedisiplinanBobot = dua((nilaiDisiplin * bobot.kedisiplinan) / 100);
    const total = dua(Math.min(100, pendidikanBobot + kompetensiBobot + kinerjaBobot + kedisiplinanBobot));
    return {
      satpamId: s.id,
      nik: s.nik,
      nama: s.nama,
      jabatan: s.jabatan,
      tim: s.tim,
      unitKerja: s.unitKerja?.nama ?? NAMA_TIM[s.tim],
      ada: !!n,
      masukan,
      sertifikatKarate: n?.sertifikatKarate ?? false,
      fisik: h.fisik, beladiri: h.beladiri, driver: h.driver, adzan: h.adzan, kelistrikan: h.kelistrikan,
      pendidikan: nilaiPendidikan, pendidikanBobot,
      kompetensi: h.total, kompetensiBobot,
      kinerja: nilaiKinerja, kinerjaBobot, adaKinerja: !!k,
      kedisiplinan: nilaiDisiplin, kedisiplinanBobot,
      bobot,
      total,
      predikat: PREDIKAT[tingkat(total, batas)],
    };
  });
}
export type BarisNilaiSatpam = Awaited<ReturnType<typeof nilaiSatpamPeriode>>[number];

/** Pendidikan semua satpam (yang belum dihapus), satu baris per data pendidikan. */
export async function pendidikanSatpam() {
  const rows = await db.pendidikanSatpam.findMany({
    where: { satpam: { dihapusPada: null } },
    include: {
      satpam: { select: { nik: true, nama: true, tim: true } },
      ijazah: { select: { id: true, namaAsli: true } },
      transkrip: { select: { id: true, namaAsli: true } },
    },
    orderBy: [{ satpam: { nama: "asc" } }, { tahunLulus: "desc" }],
  });
  return rows.map((p) => ({
    id: p.id,
    satpamId: p.satpamId,
    nik: p.satpam.nik,
    nama: p.satpam.nama,
    tim: p.satpam.tim,
    jenjang: p.jenjang,
    jurusan: p.jurusan,
    institusi: p.institusi,
    tahunLulus: p.tahunLulus,
    ijazah: p.ijazah,
    transkrip: p.transkrip,
    status: p.status,
    catatan: p.catatanValidasi,
  }));
}
export type BarisPendidikanSatpam = Awaited<ReturnType<typeof pendidikanSatpam>>[number];

/** Satu baris per data kompetensi, untuk daftar kelola di Rekam Jejak Satpam. */
export async function kompetensiSatpam() {
  const rows = await db.kompetensiSatpam.findMany({
    where: { satpam: { dihapusPada: null } },
    include: { satpam: { select: { nik: true, nama: true } }, bukti: { select: { id: true, namaAsli: true } } },
    orderBy: [{ satpam: { nama: "asc" } }, { jenis: "asc" }, { createdAt: "asc" }],
  });
  return rows.map((k) => ({
    id: k.id,
    satpamId: k.satpamId,
    nik: k.satpam.nik,
    nama: k.satpam.nama,
    jenis: k.jenis,
    keterangan: k.keterangan,
    bukti: k.bukti,
    status: k.status,
    catatan: k.catatanValidasi,
  }));
}
export type BarisKompetensiSatpam = Awaited<ReturnType<typeof kompetensiSatpam>>[number];

const daftar = (isi: string[]) => (isi.length ? isi.map((t, i) => `${i + 1}. ${t}`).join("\n") : "-");

/**
 * Susunan seperti Rekam Jejak Pegawai: satu baris per satpam aktif, tiap sel daftar bernomor.
 * Pendidikan, lalu Kompetensi (Tes Fisik, Bela Diri, Driver, Azan, Kelistrikan).
 */
export async function barisRekamJejakSatpam({ q, tim }: { q?: string; tim?: string }) {
  const kata = q?.trim();
  const rows = await db.satpam.findMany({
    where: {
      dihapusPada: null,
      status: "AKTIF",
      tim: dalam(TIM, tim),
      nama: kata ? { contains: kata, mode: "insensitive" } : undefined,
    },
    include: {
      pendidikan: { where: { status: "DITERIMA" }, orderBy: [{ tahunLulus: "asc" }, { id: "asc" }] },
      kompetensi: { where: { status: "DITERIMA" }, orderBy: [{ createdAt: "asc" }, { id: "asc" }] },
    },
    orderBy: [{ nama: "asc" }, { id: "asc" }],
  });
  const JENJANG: Record<string, string> = { SMA: "SMA/sederajat", D1: "D-1", D2: "D-2", D3: "D-3", D4: "D-4", S1: "S-1", S2: "S-2", S3: "S-3" };
  const jenis = ["TES_FISIK", "BELA_DIRI", "DRIVER", "AZAN", "KELISTRIKAN"] as const;
  return rows.map((s) => ({
    id: s.id,
    nik: s.nik,
    nama: s.nama,
    jabatan: s.jabatan,
    tim: s.tim,
    isi: [
      daftar(s.pendidikan.map((p) => `${JENJANG[p.jenjang] ?? p.jenjang} ${p.jurusan}`)),
      daftar(s.pendidikan.map((p) => p.institusi)),
      ...jenis.map((j) => daftar(s.kompetensi.filter((k) => k.jenis === j).map((k) => `${k.keterangan}${k.buktiId ? " (ada bukti)" : ""}`))),
    ],
  }));
}

// ---------- Validasi ----------

/** Pengajuan satpam yang menunggu Kepegawaian, terlama dulu. */
export async function antreanValidasiSatpam() {
  const [pendidikan, kompetensi] = await Promise.all([
    db.pendidikanSatpam.findMany({
      where: { status: "MENUNGGU", satpam: { dihapusPada: null } },
      include: { satpam: { select: { nik: true, nama: true, tim: true } }, ijazah: { select: { id: true, namaAsli: true } }, transkrip: { select: { id: true, namaAsli: true } } },
    }),
    db.kompetensiSatpam.findMany({
      where: { status: "MENUNGGU", satpam: { dihapusPada: null } },
      include: { satpam: { select: { nik: true, nama: true, tim: true } }, bukti: { select: { id: true, namaAsli: true } } },
    }),
  ]);
  const rows = [
    ...pendidikan.map((p) => ({
      jenis: "pendidikan" as const,
      id: p.id,
      nik: p.satpam.nik,
      nama: p.satpam.nama,
      tim: p.satpam.tim,
      ringkas: `${p.jenjang} ${p.jurusan}, ${p.institusi} (${p.tahunLulus})`,
      berkas: [["Ijazah", p.ijazah], ["Transkrip", p.transkrip]] as [string, { id: string; namaAsli: string } | null][],
      diajukan: p.diajukanPada?.getTime() ?? 0,
      versi: p.updatedAt.toISOString(),
    })),
    ...kompetensi.map((k) => ({
      jenis: "kompetensi" as const,
      id: k.id,
      nik: k.satpam.nik,
      nama: k.satpam.nama,
      tim: k.satpam.tim,
      ringkas: `${LABEL_KOMPETENSI[k.jenis]}: ${k.keterangan}`,
      berkas: [["Bukti", k.bukti]] as [string, { id: string; namaAsli: string } | null][],
      diajukan: k.diajukanPada?.getTime() ?? 0,
      versi: k.updatedAt.toISOString(),
    })),
  ];
  return rows.sort((a, b) => a.diajukan - b.diajukan);
}
export type BarisAntreanSatpam = Awaited<ReturnType<typeof antreanValidasiSatpam>>[number];

export async function jumlahMenungguSatpam() {
  const [a, b] = await Promise.all([
    db.pendidikanSatpam.count({ where: { status: "MENUNGGU", satpam: { dihapusPada: null } } }),
    db.kompetensiSatpam.count({ where: { status: "MENUNGGU", satpam: { dihapusPada: null } } }),
  ]);
  return a + b;
}

// ---------- Untuk satpam yang login (satpamId SELALU dari sesi) ----------

export const profilSatpam = (satpamId: string) => db.satpam.findFirst({ where: { id: satpamId, dihapusPada: null } });

export async function pendidikanSaya(satpamId: string) {
  const rows = await db.pendidikanSatpam.findMany({
    where: { satpamId },
    include: { ijazah: { select: { id: true, namaAsli: true } }, transkrip: { select: { id: true, namaAsli: true } } },
    orderBy: [{ tahunLulus: "desc" }, { createdAt: "desc" }],
  });
  return rows.map((p) => ({
    id: p.id, satpamId, jenjang: p.jenjang, jurusan: p.jurusan, institusi: p.institusi, tahunLulus: p.tahunLulus,
    ijazah: p.ijazah, transkrip: p.transkrip, status: p.status, catatan: p.catatanValidasi,
  }));
}
export type BarisPendidikanSaya = Awaited<ReturnType<typeof pendidikanSaya>>[number];

export async function kompetensiSaya(satpamId: string) {
  const rows = await db.kompetensiSatpam.findMany({
    where: { satpamId },
    include: { bukti: { select: { id: true, namaAsli: true } } },
    orderBy: [{ jenis: "asc" }, { createdAt: "asc" }],
  });
  return rows.map((k) => ({ id: k.id, satpamId, jenis: k.jenis, keterangan: k.keterangan, bukti: k.bukti, status: k.status, catatan: k.catatanValidasi }));
}
export type BarisKompetensiSaya = Awaited<ReturnType<typeof kompetensiSaya>>[number];

/** Satpam pemilik berkas (ijazah, transkrip, atau bukti kompetensi) ini? */
export async function berkasMilikSatpam(berkasId: string, satpamId: string) {
  const [a, b] = await Promise.all([
    db.pendidikanSatpam.count({ where: { satpamId, OR: [{ ijazahId: berkasId }, { transkripId: berkasId }] } }),
    db.kompetensiSatpam.count({ where: { satpamId, buktiId: berkasId } }),
  ]);
  return a + b > 0;
}

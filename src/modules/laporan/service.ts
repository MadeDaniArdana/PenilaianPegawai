// Menyusun isi laporan (tanpa format). Format PDF/Excel ada di src/lib/export.
import { z } from "zod";
import { db } from "@/lib/db";
import { jabatanLengkap } from "@/lib/jabatan";
import { tingkat } from "@/lib/scoring/engine";
import { formatTanggal, hariIni } from "@/lib/tanggal";
import { itemSampai, muatKonfigurasi } from "@/modules/penilaian/hitung";
import { matriksKompetensi, type Matriks } from "@/modules/penilaian/matriks-kompetensi";
import { rincianKompetensi } from "@/modules/penilaian/rincian";
import { penandaLaporan, type Penanda } from "@/modules/ttd/service";
import { wherePegawai } from "@/modules/pegawai/queries";
import { angka, LABEL_KINERJA, LABEL_POTENSI, LABEL_PREDIKAT } from "@/modules/penilaian/label";
import { peringkat } from "@/modules/penilaian/peringkat";
import { daftarKinerja, nilaiPeriode, pilihPeriode, type BarisNilai } from "@/modules/penilaian/queries";
import { rekapNilai } from "@/modules/penilaian/rekap";
import { filterSchema, LABEL_STATUS } from "@/modules/pegawai/schema";
import { barisRekamJejak, KOLOM_REKAM_JEJAK } from "./rekam-jejak";
import { KATEGORI, pelatihan } from "@/modules/pelatihan/schema";
import { LABEL_SEMESTER } from "@/modules/periode/schema";
import { LABEL_JENIS } from "@/modules/unit-kerja/schema";
import { defJenis } from "@/modules/validasi/jenis";
import { rekamEkspor, whereRekam } from "@/modules/validasi/queries";
import { LABEL_LEVEL } from "@/modules/validasi/tipe";

export type Laporan = {
  judul: string;
  filter: string;
  tanggalCetak: string;
  /** lebar relatif (dipakai PDF dan Excel); `grup` = judul bersama di atas beberapa kolom berurutan */
  kolom: { label: string; lebar: number; grup?: string }[];
  baris: string[][];
  /** Banyaknya kolom pertama yang selnya digabung bila berurutan sama. */
  gabung?: number;
  /** Nomor baris rata-rata: label di kolom ke-2, nilai dan predikat di dua kolom terakhir. */
  ringkasan?: number[];
  /** Nomor baris judul unit kerja (teks di kolom pertama); gabungan sel tidak melewatinya. */
  bagian?: number[];
  /** Bila diisi, dicetak sebagai matriks per pegawai (kolom dan baris di atas diabaikan). */
  matriks?: Matriks;
  /** Tabel yang sangat lebar dicetak di A3. */
  kertas?: "A3";
  /** Kosong = laporan tanpa blok tanda tangan. */
  penanda: Penanda[];
};

export const JENIS_LAPORAN = [
  "pegawai", "pelatihan", "pendidikan", "prestasi", "organisasi",
  "kinerja", "penilaian", "kompetensi", "rekap", "rekam-jejak",
] as const;
export type JenisLaporan = (typeof JENIS_LAPORAN)[number];

const BERTANDA_TANGAN: JenisLaporan[] = ["rekam-jejak", "kompetensi", "kinerja", "rekap", "penilaian"];

type Isi = Omit<Laporan, "tanggalCetak" | "penanda">;

const opsional = <T extends z.ZodType>(s: T) => s.optional().catch(undefined);
const dari = <T extends Record<string, string>>(o: T) =>
  opsional(z.enum(Object.keys(o) as [keyof T & string, ...(keyof T & string)[]]));

const filterPelatihan = z.object({
  q: opsional(z.string().trim().max(100)),
  unit: opsional(z.uuid()),
  jenisUnit: dari(LABEL_JENIS),
  kategori: dari(KATEGORI),
  level: dari(LABEL_LEVEL),
  jenisPelatihan: opsional(z.string().trim().max(150)),
  periode: opsional(z.uuid()),
});

const kolom = (...isi: [string, number][]) => isi.map(([label, lebar]) => ({ label, lebar }));
const sebut = (isi: [string, string | undefined | null][]) =>
  isi.filter(([, v]) => v).map(([k, v]) => `${k}: ${v}`).join("; ") || "Tanpa filter";

const namaUnit = async (id?: string) => (id ? (await db.unitKerja.findUnique({ where: { id } }))?.nama : undefined);

/**
 * Baris dengan `kunci` sama dikumpulkan (urutan kemunculan dipertahankan). Kolom bersama diulang di tiap
 * baris, lalu digabung oleh PDF/Excel lewat `gabung`; nomornya per kelompok, bukan per baris.
 */
function gabungkan<T>(rows: T[], kunci: (r: T) => string, bersama: (r: T) => string[], sisa: (r: T, urut: number, banyak: number) => string[]) {
  return [...Map.groupBy(rows, kunci).values()].flatMap((anggota, i) =>
    anggota.map((r, j) => [String(i + 1), ...bersama(anggota[0]), ...sisa(r, j, anggota.length)]),
  );
}

/** Kelompokkan per unit kerja (urut nama): baris judul unit, lalu isinya. Nomor mulai dari 1 tiap unit. */
function perUnit<T>(rows: T[], unit: (r: T) => string, susun: (anggota: T[], unit: string) => { baris: string[][]; ringkasan?: number[] }) {
  const hasil = { baris: [] as string[][], bagian: [] as number[], ringkasan: [] as number[] };
  const kelompok = [...Map.groupBy(rows, unit)].sort(([a], [b]) => a.localeCompare(b, "id"));
  for (const [nama, anggota] of kelompok) {
    const isi = susun(anggota, nama);
    const lebar = isi.baris[0].length;
    hasil.bagian.push(hasil.baris.length);
    hasil.baris.push([`Unit Kerja: ${nama}`, ...Array<string>(lebar - 1).fill("")]);
    hasil.ringkasan.push(...(isi.ringkasan ?? []).map((i) => i + hasil.baris.length));
    hasil.baris.push(...isi.baris);
  }
  return hasil;
}

async function laporanPegawai(params: Record<string, string>): Promise<Isi> {
  const f = filterSchema.parse(params);
  const rows = await db.pegawai.findMany({
    where: wherePegawai(f),
    include: { unitKerja: true },
    orderBy: [f.sort === "unit" ? { unitKerja: { nama: f.arah } } : { [f.sort]: f.arah }, { id: "asc" }],
  });
  return {
    judul: "Data Pegawai",
    filter: sebut([
      ["Pencarian", f.q],
      ["Jenis unit", f.jenis && LABEL_JENIS[f.jenis]],
      ["Unit kerja", await namaUnit(f.unit)],
      ["Jabatan", f.jabatan],
      ["Status", f.status && LABEL_STATUS[f.status]],
    ]),
    kolom: kolom(["No", 4], ["NIK", 12], ["NITK", 11], ["Nama", 24], ["Jabatan", 30], ["Mulai Kerja", 10], ["Email", 24], ["Status", 8]),
    ...perUnit(rows, (p) => p.unitKerja.nama, (anggota) => ({
      baris: anggota.map((p, i) => [
        String(i + 1), p.nik, p.nitk ?? "-", p.nama, jabatanLengkap(p.jabatan, p.unitKerja.nama),
        formatTanggal(p.mulaiKerja), p.email ?? "-", LABEL_STATUS[p.status],
      ]),
    })),
  };
}

/** Hanya status DITERIMA. Satu baris per orang; pelatihan yang sama digabung selnya. */
async function laporanPelatihan(params: Record<string, string>, pegawaiId?: string): Promise<Isi> {
  const f = filterPelatihan.parse(params);
  const periode = f.periode ? await db.periode.findUnique({ where: { id: f.periode } }) : null;
  const where = whereRekam(pelatihan, { ...f, status: "DITERIMA", rentang: periode ?? undefined });
  const rows = await db.pelatihan.findMany({
    // pegawaiId (dari sesi) selalu menang atas filter apa pun.
    where: { ...(where as object), ...(pegawaiId ? { pegawaiId } : {}) },
    include: { pegawai: { select: { nama: true, unitKerja: { select: { nama: true } } } } },
    orderBy: [{ nama: "asc" }, { pegawai: { nama: "asc" } }, { id: "asc" }],
  });
  const susun = (anggota: typeof rows) => ({
    baris: gabungkan(
      anggota,
      (r) => JSON.stringify([r.nama, r.jenis, r.lembaga, r.level, r.kategori, r.tanggalMulai]),
      (r) => [r.nama, r.jenis, r.lembaga, LABEL_LEVEL[r.level], KATEGORI[r.kategori], formatTanggal(r.tanggalMulai)],
      (r, urut, banyak) => [banyak > 1 ? `${urut + 1}. ${r.pegawai.nama}` : r.pegawai.nama],
    ),
  });
  return {
    judul: "Data Pelatihan dan Sertifikasi",
    filter: sebut([
      ["Pencarian", f.q],
      ["Periode", periode && `${periode.tahunAkademik} ${LABEL_SEMESTER[periode.semester]}`],
      ["Kategori", f.kategori && KATEGORI[f.kategori]],
      ["Jenis pelatihan", f.jenisPelatihan],
      ["Level", f.level && LABEL_LEVEL[f.level]],
      ["Jenis unit", f.jenisUnit && LABEL_JENIS[f.jenisUnit]],
      ["Unit kerja", await namaUnit(f.unit)],
    ]),
    kolom: kolom(["No", 4], ["Nama atau Skema", 28], ["Jenis", 14], ["Lembaga", 22], ["Level", 10], ["Kategori", 17], ["Tanggal", 11], ["Peserta", 26]),
    // Unduhan pegawai hanya berisi miliknya sendiri, jadi tidak perlu judul unit.
    ...(pegawaiId ? susun(rows) : perUnit(rows, (r) => r.pegawai.unitKerja.nama, susun)),
    gabung: 7,
  };
}

/** Pendidikan, prestasi, organisasi: hanya Diterima, mengikuti filter halaman; data satu orang digabung. */
async function laporanRekam(slug: "pendidikan" | "prestasi" | "organisasi", params: Record<string, string>): Promise<Isi> {
  const def = defJenis(slug);
  const f = filterPelatihan.parse(params);
  const rows = await rekamEkspor(def, { ...f, status: "DITERIMA" });
  const label = (nama: string, v: string) => def.isian.find((i) => i.name === nama)?.opsi?.[v] ?? (v || "-");
  return {
    judul: `Data ${def.label}`,
    filter: sebut([
      ["Pencarian", f.q],
      ["Level", slug === "prestasi" ? f.level && LABEL_LEVEL[f.level] : undefined],
      ["Jenis unit", f.jenisUnit && LABEL_JENIS[f.jenisUnit]],
      ["Unit kerja", await namaUnit(f.unit)],
    ]),
    kolom: kolom(["No", 4], ["Nama", 24], ["Jabatan", 22], ...def.isian.map((i): [string, number] => [i.label, 18])),
    ...perUnit(rows, (r) => r.unit, (anggota) => ({
      baris: gabungkan(
        anggota,
        (r) => r.pegawaiId,
        (r) => [r.pegawai, r.jabatan],
        (r) => def.isian.map((x) => label(x.name, r.nilai[x.name])),
      ),
    })),
    gabung: 3,
  };
}

type JenisNilai = "kinerja" | "penilaian" | "kompetensi";

const total = (r: BarisNilai) => (r.adaKinerja ? angka(r.total) : "-");
const predikat = (r: BarisNilai) => (r.adaKinerja ? LABEL_PREDIKAT[r.predikat] : "-");

/** Menu kelompok Penilaian: periode, unit, dan urutan sama dengan yang dipilih di halaman. */
async function laporanNilai(jenis: JenisNilai, params: Record<string, string>): Promise<Isi> {
  const f = z.object({ periode: opsional(z.uuid()), unit: opsional(z.uuid()) }).parse(params);
  const { periode } = await pilihPeriode(f.periode);
  const unit = await namaUnit(f.unit);
  const keterangan = sebut([
    ["Periode", periode && `${periode.tahunAkademik} ${LABEL_SEMESTER[periode.semester]}`],
    ["Unit kerja", unit],
    ["Status", periode && jenis !== "kinerja" ? (periode.ditutup ? "Final (periode ditutup)" : "Sementara") : undefined],
  ]);

  if (jenis === "kinerja") {
    const rows = periode ? await daftarKinerja(periode.id) : [];
    return {
      judul: "Nilai Kinerja",
      filter: keterangan,
      kolom: kolom(["No", 4], ["Nama", 28], ["Jabatan", 24], ["Ketercapaian Progja", 14], ["Kuesioner", 12]),
      ...perUnit(rows, (r) => r.unitKerja, (anggota) => ({
        baris: anggota.map((r, i) => [String(i + 1), r.nama, r.jabatan, r.ketercapaianProgja || "-", r.kuesioner || "-"]),
      })),
    };
  }

  const semua = (periode ? await nilaiPeriode(periode) : []).filter((r) => !f.unit || r.unitKerjaId === f.unit);
  const dasar = (r: BarisNilai, i: number) => [String(i + 1), r.nama, r.jabatan];
  const awal: [string, number][] = [["No", 4], ["Nama", 24], ["Jabatan", 22]];

  if (jenis === "penilaian") {
    return {
      judul: "Evaluasi Kinerja",
      filter: keterangan,
      kolom: kolom(...awal, ["Pendidikan", 10], ["Kompetensi", 11], ["Kinerja", 9], ["Total", 8], ["Predikat", 12], ["Kategori", 30]),
      ...perUnit(semua, (r) => r.unitKerja, (anggota) => ({
        baris: anggota.map((r, i) => [
          ...dasar(r, i),
          angka(r.nilaiPendidikan),
          angka(r.nilaiKompetensi),
          r.adaKinerja ? angka(r.nilaiKinerja) : "-",
          total(r),
          predikat(r),
          r.adaKinerja ? `Potensi ${LABEL_POTENSI[r.tingkatPotensi]} / Kinerja ${LABEL_KINERJA[r.tingkatKinerja]}` : "-",
        ]),
      })),
    };
  }

  // Susunan seperti lembar "NILAI KOMPETENSI"; per unit kerja, di dalamnya urutan nilai kompetensi.
  const urut = peringkat(semua, "kompetensi").sort((a, b) => a.unitKerja.localeCompare(b.unitKerja, "id"));
  const items = periode
    ? await db.pegawai.findMany({ where: { id: { in: urut.map((r) => r.pegawaiId) } }, include: itemSampai(periode) })
    : [];
  const itemMilik = new Map(items.map((p) => [p.id, p]));
  // Periode tertutup memakai skor dan bobot saat ditutup.
  const snapshot = periode?.ditutup
    ? await db.hasilPenilaian.findFirst({ where: { periodeId: periode.id }, select: { konfigurasiSnapshot: true } })
    : null;
  const cfg = (snapshot?.konfigurasiSnapshot as Awaited<ReturnType<typeof muatKonfigurasi>> | undefined) ?? (await muatKonfigurasi(db));
  return {
    judul: "Rekap Nilai Kompetensi Tenaga Kependidikan",
    filter: keterangan,
    kolom: [],
    baris: [],
    matriks: matriksKompetensi(
      urut.map((r) => ({ nama: r.nama, jabatan: r.jabatan, unit: r.unitKerja })),
      urut.map((r) => rincianKompetensi(itemMilik.get(r.pegawaiId)!, cfg)),
    ),
  };
}

/** Susunan seperti lembar "REKAP_NILAI": tahun dan semester digabung, tiap semester ditutup baris rata-rata. */
async function laporanRekap(params: Record<string, string>): Promise<Isi> {
  const f = z.object({ periode: opsional(z.uuid()), unit: opsional(z.uuid()) }).parse(params);
  const { baris, bobot } = await rekapNilai({ periodeId: f.periode, unitId: f.unit });
  const { ambang } = await muatKonfigurasi(db);
  const periode = f.periode ? await db.periode.findUnique({ where: { id: f.periode } }) : null;
  const predikat = Object.values(LABEL_PREDIKAT);

  /** Per tahun dan semester; tiap semester ditutup rata-ratanya. `anggotaSaja` = tanpa baris orang. */
  const susun = (daftar: typeof baris, sebutan: string, rerataSaja = false) => {
    const isi: string[][] = [];
    const ringkasan: number[] = [];
    for (const id of new Set(baris.map((r) => r.periodeId))) {
      const anggota = daftar.filter((r) => r.periodeId === id);
      if (!anggota.length) continue;
      const { tahunAkademik, semester } = anggota[0];
      if (!rerataSaja) {
        anggota.forEach((r, i) =>
          isi.push([
            tahunAkademik, semester, `${i + 1}. ${r.nama}`, r.jabatan,
            angka(r.pendidikan), angka(r.pendidikanBobot),
            angka(r.kompetensi), angka(r.kompetensiBobot),
            angka(r.kinerja), angka(r.kinerjaBobot),
            angka(r.total), LABEL_PREDIKAT[r.predikat],
          ]),
        );
      }
      const rata = anggota.reduce((a, r) => a + r.total, 0) / anggota.length;
      ringkasan.push(isi.length);
      isi.push([
        tahunAkademik,
        `Nilai Rerata ${sebutan} Semester ${semester} TA. ${tahunAkademik}`,
        "", "", "", "", "", "", "", "",
        angka(rata), predikat[tingkat(rata, ambang)],
      ]);
    }
    return { baris: isi, ringkasan };
  };

  const hasil = perUnit(baris, (r) => r.unitKerja, (anggota, unit) => susun(anggota, unit));
  // Rata-rata seluruh tenaga kependidikan, bila lebih dari satu unit.
  if (hasil.bagian.length > 1) {
    const semua = susun(baris, "Tenaga Kependidikan", true);
    hasil.bagian.push(hasil.baris.length);
    hasil.baris.push(["Seluruh Unit Kerja", ...Array<string>(11).fill("")]);
    hasil.ringkasan.push(...semua.ringkasan.map((i) => i + hasil.baris.length));
    hasil.baris.push(...semua.baris);
  }

  const grup = (nama: string, persen: number) => [
    { label: "Nilai", lebar: 8, grup: nama },
    { label: `${persen}%`, lebar: 8, grup: nama },
  ];
  return {
    judul: "Rekapitulasi Penilaian Tenaga Kependidikan",
    filter: sebut([
      ["Periode", periode && `${periode.tahunAkademik} ${LABEL_SEMESTER[periode.semester]}`],
      ["Unit kerja", await namaUnit(f.unit)],
    ]),
    kolom: [
      ...kolom(["Tahun Akademik", 10], ["Semester", 8], ["Nama Tendik", 24], ["Jabatan", 26]),
      ...grup("Kualifikasi Pendidikan", bobot.pendidikan),
      ...grup("Kompetensi", bobot.kompetensi),
      ...grup("Kinerja", bobot.kinerja),
      ...kolom(["Total Nilai", 9], ["Predikat", 12]),
    ],
    ...hasil,
    gabung: 2,
  };
}

async function laporanRekamJejak(params: Record<string, string>): Promise<Isi> {
  const f = z.object({ q: opsional(z.string().trim().max(100)), unit: opsional(z.uuid()) }).parse(params);
  return {
    judul: "Rekam Jejak Tenaga Kependidikan",
    filter: sebut([
      ["Pencarian", f.q],
      ["Unit kerja", await namaUnit(f.unit)],
    ]),
    kolom: KOLOM_REKAM_JEJAK,
    ...perUnit(await barisRekamJejak(f), (r) => r.unit, (anggota) => ({
      baris: anggota.map((r, i) => [String(i + 1), ...r.isi]),
    })),
    kertas: "A3",
  };
}

export async function susunLaporan(jenis: JenisLaporan, params: Record<string, string>, pegawaiId?: string): Promise<Laporan> {
  const isi =
    jenis === "pegawai"
      ? await laporanPegawai(params)
      : jenis === "pelatihan"
        ? await laporanPelatihan(params, pegawaiId)
        : jenis === "pendidikan" || jenis === "prestasi" || jenis === "organisasi"
          ? await laporanRekam(jenis, params)
          : jenis === "rekap"
            ? await laporanRekap(params)
            : jenis === "rekam-jejak"
              ? await laporanRekamJejak(params)
              : await laporanNilai(jenis, params);
  // pegawaiId terisi = unduhan oleh pegawai: tidak pernah memuat tanda tangan.
  const penanda = !pegawaiId && BERTANDA_TANGAN.includes(jenis) ? await penandaLaporan() : [];
  return { ...isi, tanggalCetak: formatTanggal(hariIni()), penanda };
}

// Menyusun isi laporan (tanpa format). Format PDF/Excel ada di src/lib/export.
import { z } from "zod";
import { db } from "@/lib/db";
import { jabatanLengkap } from "@/lib/jabatan";
import { formatTanggal, hariIni, masaKerja } from "@/lib/tanggal";
import { matriksKompetensi, type Matriks } from "@/modules/penilaian/matriks-kompetensi";
import { penandaLaporan, type Penanda } from "@/modules/ttd/service";
import { wherePegawai } from "@/modules/pegawai/queries";
import { angka, LABEL_KINERJA, LABEL_POTENSI, LABEL_PREDIKAT } from "@/modules/penilaian/label";
import { peringkat } from "@/modules/penilaian/peringkat";
import { daftarKinerja, matriksKompetensiPeriode, nilaiPeriode, pilihPeriode } from "@/modules/penilaian/queries";
import { rekapNilai } from "@/modules/penilaian/rekap";
import { filterSchema, LABEL_KETERANGAN, LABEL_STATUS } from "@/modules/pegawai/schema";
import { barisRekamJejak, KOLOM_REKAM_JEJAK } from "./rekam-jejak";
import { KATEGORI, pelatihan } from "@/modules/pelatihan/schema";
import { LABEL_SEMESTER } from "@/modules/periode/schema";
import { LABEL_JENIS } from "@/modules/unit-kerja/schema";
import { nilaiKedisiplinan } from "@/lib/scoring/engine";
import { JENJANG } from "@/lib/scoring/jenjang";
import { barisRekamJejakSatpam, daftarSatpam, nilaiSatpamPeriode, satpamAktif } from "@/modules/satpam/queries";
import { LABEL_JABATAN, LABEL_TIM } from "@/modules/satpam/skor";
import { defJenis } from "@/modules/validasi/jenis";
import { rekamEkspor, whereRekam } from "@/modules/validasi/queries";
import { LABEL_LEVEL } from "@/modules/validasi/tipe";

export type Tambahan = { judul: string; kolom: { label: string; lebar: number; span: number }[]; baris: string[][]; bagian: number[] };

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
  /**
   * Bila diisi, dokumen terdiri dari beberapa bagian (satu per semester, lalu gabungan Ganjil/Genap). Tiap bagian
   * memakai kop sendiri dengan `subjudul` sebagai baris ketiga dan tabelnya sendiri; kolom/baris di atas diabaikan.
   * Blok tanda tangan hanya di akhir bagian terakhir.
   */
  seksi?: { subjudul: string; kolom: Laporan["kolom"]; baris: string[][] }[];
  /** Bila diisi, dicetak sebagai matriks per pegawai (kolom dan baris di atas diabaikan). */
  matriks?: Matriks;
  /**
   * Tabel-tabel tambahan di bawah tabel utama (ringkasan tahunan, peringkat). `span` = jumlah kolom tabel utama
   * yang dipakai tiap kolom di Excel (jumlahnya harus sama dengan banyak kolom tabel utama).
   */
  tambahan?: Tambahan[];
  /** Tabel yang sangat lebar dicetak di A3. */
  kertas?: "A3";
  /** Kosong = laporan tanpa blok tanda tangan. */
  penanda: Penanda[];
};

export const JENIS_LAPORAN = [
  "pegawai", "pelatihan", "pendidikan", "prestasi", "organisasi",
  "kinerja", "penilaian", "kompetensi", "rekap", "rekam-jejak",
  "satpam", "satpam-pendidikan", "satpam-rekam-jejak", "satpam-kinerja", "satpam-kedisiplinan", "satpam-kompetensi", "satpam-rekap", "satpam-penilaian",
] as const;
export type JenisLaporan = (typeof JENIS_LAPORAN)[number];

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
  let no = 0;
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
    kolom: kolom(["No", 4], ["NIK", 12], ["NITK", 11], ["Nama", 24], ["Jabatan", 30], ["Mulai Kerja", 10], ["Masa Kerja", 14], ["Email", 24], ["No Telp", 14], ["Keterangan", 11], ["Status", 8]),
    // Nomor urut berlanjut melewati semua unit kerja (tidak mulai dari 1 lagi tiap unit).
    ...perUnit(rows, (p) => p.unitKerja.nama, (anggota) => ({
      baris: anggota.map((p) => [
        String(++no), p.nik, p.nitk ?? "-", p.nama, jabatanLengkap(p.jabatan, p.unitKerja.nama),
        formatTanggal(p.mulaiKerja), masaKerja(p.mulaiKerja), p.email ?? "-", p.telepon ?? "-",
        p.keterangan ? LABEL_KETERANGAN[p.keterangan] : "-", LABEL_STATUS[p.status],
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

type JenisNilai = "kinerja" | "kompetensi";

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
    const rows = periode ? await daftarKinerja(periode) : [];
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

  // Susunan seperti lembar "NILAI KOMPETENSI"; per unit kerja, di dalamnya urutan nilai kompetensi.
  const urut = peringkat(semua, "kompetensi").sort((a, b) => a.unitKerja.localeCompare(b.unitKerja, "id"));
  const matriks = periode ? (await matriksKompetensiPeriode(periode, urut)).matriks : matriksKompetensi([], []);
  return {
    judul: "Rekap Nilai Kompetensi Tenaga Kependidikan",
    filter: keterangan,
    kolom: [],
    baris: [],
    matriks,
  };
}

/**
 * Rekap Nilai / Evaluasi. Satu bagian per semester (kop dan tabel sendiri; No menghitung tendik, unit kerja jadi kolom).
 * Periode Ganjil/Genap menambah satu bagian gabungan (rata-rata setahun) di akhir.
 */
async function laporanRekap(params: Record<string, string>, evaluasi = false): Promise<Isi> {
  const f = z.object({ periode: opsional(z.uuid()), unit: opsional(z.uuid()) }).parse(params);
  const { baris, bobot, tahunan, ringkasan } = await rekapNilai({ periodeId: f.periode, unitId: f.unit });
  const periode = f.periode ? await db.periode.findUnique({ where: { id: f.periode } }) : null;
  const unit = await namaUnit(f.unit);
  // Jabatan tinggi di atas: Kepala, lalu Wakil/Sekretaris/Koordinator/Ketua, lalu lainnya, Staf paling bawah.
  const tingkatJabatan = (j: string) => (/^kepala/i.test(j) ? 0 : /^(wakil|sekretaris|koordinator|ketua)/i.test(j) ? 1 : /^staf/i.test(j) ? 3 : 2);
  const urutUnit = <T extends { unitKerja: string; jabatan: string; nama: string }>(rows: T[]) =>
    [...rows].sort(
      (a, b) =>
        a.unitKerja.localeCompare(b.unitKerja, "id") ||
        tingkatJabatan(a.jabatan) - tingkatJabatan(b.jabatan) ||
        a.jabatan.localeCompare(b.jabatan, "id") ||
        a.nama.localeCompare(b.nama, "id"),
    );
  const sufiks = unit ? ` - Unit Kerja: ${unit}` : "";
  const kategori = (potensi: (typeof baris)[number]["tingkatPotensi"], kinerja: (typeof baris)[number]["tingkatKinerja"]) =>
    `Potensi ${LABEL_POTENSI[potensi]} / Kinerja ${LABEL_KINERJA[kinerja]}`;

  const grup = (nama: string, persen: number) => [
    { label: "Nilai", lebar: 10, grup: nama },
    { label: `${persen}%`, lebar: 9, grup: nama },
  ];
  const kolomSemester = [
    ...kolom(["No", 5], ["Nama Tendik", 24], ["Jabatan", 26], ["Unit Kerja", 20]),
    ...grup("Kualifikasi Pendidikan", bobot.pendidikan),
    ...grup("Kompetensi", bobot.kompetensi),
    ...grup("Kinerja", bobot.kinerja),
    ...grup("Kedisiplinan", bobot.kedisiplinan ?? 0),
    ...kolom(["Total Nilai", 9], ["Predikat", 12]),
    ...(evaluasi ? kolom(["Kategori", 32]) : []),
  ];

  // Satu bagian per periode semester, urutan periode lama -> baru.
  const seksi: NonNullable<Isi["seksi"]> = [...Map.groupBy(baris, (r) => r.periodeId).values()].map((rows) => ({
    subjudul: `Semester ${rows[0].semester} TA.${rows[0].tahunAkademik}${sufiks}`,
    kolom: kolomSemester,
    baris: urutUnit(rows).map((r, i) => [
      String(i + 1), r.nama, r.jabatan, r.unitKerja,
      angka(r.pendidikan), angka(r.pendidikanBobot),
      angka(r.kompetensi), angka(r.kompetensiBobot),
      angka(r.kinerja), angka(r.kinerjaBobot),
      angka(r.kedisiplinan), angka(r.kedisiplinanBobot),
      angka(r.total), LABEL_PREDIKAT[r.predikat],
      ...(evaluasi ? [kategori(r.tingkatPotensi, r.tingkatKinerja)] : []),
    ]),
  }));

  if (tahunan) {
    seksi.push({
      subjudul: `Semester Ganjil dan Genap TA.${tahunan} (Rata-rata)${sufiks}`,
      kolom: [
        ...kolom(["No", 5], ["Nama Tendik", 24], ["Jabatan", 26], ["Unit Kerja", 20]),
        ...kolom([`Total Nilai ${tahunan} Ganjil`, 14], [`Total Nilai ${tahunan} Genap`, 14], [`Total Nilai TA ${tahunan}`, 14], [`Nilai Rata-rata TA ${tahunan}`, 14], ["Predikat", 12]),
        ...(evaluasi ? kolom(["Kategori", 32]) : []),
      ],
      baris: urutUnit(ringkasan).map((r, i) => [
        String(i + 1), r.nama, r.jabatan, r.unitKerja,
        r.ganjil === null ? "-" : angka(r.ganjil), r.genap === null ? "-" : angka(r.genap),
        angka(r.jumlah), angka(r.rata), LABEL_PREDIKAT[r.predikat],
        ...(evaluasi ? [kategori(r.tingkatPotensi, r.tingkatKinerja)] : []),
      ]),
    });
  }
  if (!seksi.length) seksi.push({ subjudul: `${periode ? `Semester ${LABEL_SEMESTER[periode.semester]} TA.${periode.tahunAkademik}` : "Semua periode"}${sufiks}`, kolom: kolomSemester, baris: [] });

  return {
    judul: evaluasi ? "Evaluasi Kinerja Tenaga Kependidikan" : "Rekapitulasi Penilaian Tenaga Kependidikan",
    filter: sebut([["Periode", periode && `${periode.tahunAkademik} ${LABEL_SEMESTER[periode.semester]}`], ["Unit kerja", unit]]),
    kolom: [],
    baris: [],
    seksi,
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

// ---------- Satpam: susunan sama dengan laporan pegawai; "unit kerja" = tim ----------

const namaTim = (tim: string) => tim.replace("_", " ");
const filterSatpam = z.object({
  q: opsional(z.string().trim().max(100)),
  tim: dari(LABEL_TIM),
  status: opsional(z.enum(["AKTIF", "NONAKTIF", "RESIGN"])),
  periode: opsional(z.uuid()),
});
const sebutTim = (tim?: string) => (tim ? LABEL_TIM[tim as keyof typeof LABEL_TIM] : undefined);

async function laporanSatpam(jenis: JenisLaporan, params: Record<string, string>): Promise<Isi> {
  const f = filterSatpam.parse(params);
  const { periode } = await pilihPeriode(f.periode);
  const labelPeriode = periode && `${periode.tahunAkademik} ${LABEL_SEMESTER[periode.semester]}`;

  if (jenis === "satpam") {
    const rows = await daftarSatpam(f);
    let no = 0;
    return {
      judul: "Data Satpam",
      filter: sebut([["Pencarian", f.q], ["Tim", sebutTim(f.tim)], ["Status", f.status && LABEL_STATUS[f.status]]]),
      kolom: kolom(["No", 4], ["NIK", 14], ["Nama", 24], ["Jabatan", 14], ["Unit Kerja", 16], ["Mulai Kerja", 11], ["Masa Kerja", 14], ["Email", 24], ["No Telp", 14], ["Status", 8]),
      ...perUnit(rows, (r) => namaTim(r.tim), (anggota) => ({
        baris: anggota.map((r) => [String(++no), r.nik, r.nama, LABEL_JABATAN[r.jabatan], r.unitKerja || "-", r.mulaiKerja, r.masaKerja, r.email || "-", r.telepon || "-", LABEL_STATUS[r.status]]),
      })),
    };
  }

  if (jenis === "satpam-pendidikan") {
    const rows = await db.pendidikanSatpam.findMany({
      where: { status: "DITERIMA", satpam: { dihapusPada: null, tim: f.tim, nama: f.q ? { contains: f.q, mode: "insensitive" } : undefined } },
      include: { satpam: true },
      orderBy: [{ satpam: { nama: "asc" } }, { tahunLulus: "desc" }],
    });
    return {
      judul: "Data Pendidikan Satpam",
      filter: sebut([["Pencarian", f.q], ["Tim", sebutTim(f.tim)]]),
      kolom: kolom(["No", 4], ["Nama", 24], ["Jabatan", 14], ["Jenjang", 12], ["Jurusan", 20], ["Institusi", 26], ["Tahun Lulus", 10]),
      ...perUnit(rows, (r) => namaTim(r.satpam.tim), (anggota) => ({
        baris: gabungkan(anggota, (r) => r.satpamId, (r) => [r.satpam.nama, LABEL_JABATAN[r.satpam.jabatan]], (r) => [JENJANG[r.jenjang as keyof typeof JENJANG] ?? r.jenjang, r.jurusan, r.institusi, String(r.tahunLulus)]),
      })),
      gabung: 3,
    };
  }

  if (jenis === "satpam-rekam-jejak") {
    const rows = await barisRekamJejakSatpam({ q: f.q, tim: f.tim });
    return {
      judul: "Rekam Jejak Satpam",
      filter: sebut([["Pencarian", f.q], ["Tim", sebutTim(f.tim)]]),
      kolom: [
        { label: "No", lebar: 4 }, { label: "NIK", lebar: 12 }, { label: "Nama Satpam", lebar: 22 }, { label: "Jabatan", lebar: 12 },
        { label: "Jurusan", lebar: 18, grup: "Pendidikan" }, { label: "Asal Sekolah/Perguruan Tinggi", lebar: 22, grup: "Pendidikan" },
        ...["Tes Fisik", "Bela Diri", "Driver", "Azan", "Kelistrikan"].map((label) => ({ label, lebar: 18, grup: "Kompetensi" })),
      ],
      ...perUnit(rows, (r) => namaTim(r.tim), (anggota) => ({
        baris: anggota.map((r, i) => [String(i + 1), r.nik, r.nama, LABEL_JABATAN[r.jabatan], ...r.isi]),
      })),
      kertas: "A3",
    };
  }

  const ket = sebut([["Periode", labelPeriode], ["Tim", sebutTim(f.tim)]]);
  if (jenis === "satpam-kinerja" || jenis === "satpam-kedisiplinan") {
    const [satpam, kinerja, disiplin] = periode
      ? await Promise.all([satpamAktif(), db.kinerjaSatpam.findMany({ where: { periodeId: periode.id } }), db.kedisiplinanSatpam.findMany({ where: { periodeId: periode.id } })])
      : [[], [], []];
    const rows = satpam.filter((x) => !f.tim || x.tim === f.tim);
    const teks = (n?: { toNumber(): number } | number) => (n === undefined ? "-" : String(typeof n === "number" ? n : n.toNumber()).replace(".", ","));
    if (jenis === "satpam-kinerja") {
      return {
        judul: "Nilai Kinerja Satpam", filter: ket,
        kolom: kolom(["No", 4], ["Nama", 28], ["Jabatan", 24], ["Ketercapaian Progja", 14], ["Kuesioner", 12]),
        ...perUnit(rows, (x) => namaTim(x.tim), (anggota) => ({
          baris: anggota.map((x, i) => {
            const k = kinerja.find((y) => y.satpamId === x.id);
            return [String(i + 1), x.nama, LABEL_JABATAN[x.jabatan], teks(k?.ketercapaianProgja), teks(k?.kuesioner)];
          }),
        })),
      };
    }
    return {
      judul: "Kedisiplinan Satpam", filter: ket,
      kolom: kolom(["No", 4], ["Nama", 28], ["Jabatan", 14], ["Hari Kerja", 10], ["Tepat Waktu", 11], ["Terlambat", 10], ["Tidak Hadir", 11], ["Nilai", 9]),
      ...perUnit(rows, (x) => namaTim(x.tim), (anggota) => ({
        baris: anggota.map((x, i) => {
          const d = disiplin.find((y) => y.satpamId === x.id);
          return [String(i + 1), x.nama, LABEL_JABATAN[x.jabatan], teks(d?.hariKerja), teks(d?.hadirTepatWaktu), teks(d?.terlambat), teks(d?.tidakHadir), d ? angka(nilaiKedisiplinan(d.hadirTepatWaktu, d.hariKerja)) : "-"];
        }),
      })),
    };
  }

  const nilai = periode ? (await nilaiSatpamPeriode(periode.id)).filter((x) => !f.tim || x.tim === f.tim) : [];
  if (jenis === "satpam-kompetensi") {
    return {
      judul: "Rekap Nilai Kompetensi Satpam", filter: ket,
      kolom: kolom(["No", 4], ["Nama", 26], ["Jabatan", 14], ["Tes Fisik", 10], ["Bela Diri", 10], ["Driver", 9], ["Azan", 9], ["Kelistrikan", 11], ["Nilai Kompetensi", 12]),
      ...perUnit(nilai, (x) => namaTim(x.tim), (anggota) => ({
        baris: anggota.map((x, i) => [String(i + 1), x.nama, LABEL_JABATAN[x.jabatan], angka(x.fisik.skor), angka(x.beladiri), angka(x.driver), angka(x.adzan), angka(x.kelistrikan), angka(x.kompetensi)]),
      })),
    };
  }

  // Rekap Nilai / Evaluasi: susunan dan kolom sama dengan tendik; Kompetensi berisi rata-rata lima komponen satpam.
  const ada = nilai.filter((x) => x.adaKinerja).sort((a, b) => namaTim(a.tim).localeCompare(namaTim(b.tim)) || a.jabatan.localeCompare(b.jabatan) || a.nama.localeCompare(b.nama, "id"));
  const bobot = nilai[0]?.bobot ?? { pendidikan: 0, kompetensi: 0, kinerja: 0, kedisiplinan: 0 };
  const grup = (nama: string, persen: number) => [{ label: "Nilai", lebar: 10, grup: nama }, { label: `${persen}%`, lebar: 9, grup: nama }];
  return {
    judul: jenis === "satpam-penilaian" ? "Evaluasi Kinerja Satpam" : "Rekapitulasi Penilaian Satpam",
    filter: ket,
    kolom: [],
    baris: [],
    seksi: [{
      subjudul: `${periode ? `Semester ${LABEL_SEMESTER[periode.semester]} TA.${periode.tahunAkademik}` : "Semua periode"}${f.tim ? ` - ${namaTim(f.tim)}` : ""}`,
      kolom: [
        ...kolom(["No", 5], ["Nama Satpam", 24], ["Jabatan", 14], ["Unit Kerja", 20]),
        ...grup("Kualifikasi Pendidikan", bobot.pendidikan), ...grup("Kompetensi", bobot.kompetensi),
        ...grup("Kinerja", bobot.kinerja), ...grup("Kedisiplinan", bobot.kedisiplinan ?? 0),
        ...kolom(["Total Nilai", 9], ["Predikat", 12]),
      ],
      baris: ada.map((x, i) => [
        String(i + 1), x.nama, LABEL_JABATAN[x.jabatan], x.unitKerja,
        angka(x.pendidikan), angka(x.pendidikanBobot), angka(x.kompetensi), angka(x.kompetensiBobot),
        angka(x.kinerja), angka(x.kinerjaBobot), angka(x.kedisiplinan), angka(x.kedisiplinanBobot),
        angka(x.total), LABEL_PREDIKAT[x.predikat],
      ]),
    }],
  };
}

export async function susunLaporan(jenis: JenisLaporan, params: Record<string, string>, pegawaiId?: string): Promise<Laporan> {
  const isi =
    jenis.startsWith("satpam")
      ? await laporanSatpam(jenis, params)
      : jenis === "pegawai"
      ? await laporanPegawai(params)
      : jenis === "pelatihan"
        ? await laporanPelatihan(params, pegawaiId)
        : jenis === "pendidikan" || jenis === "prestasi" || jenis === "organisasi"
          ? await laporanRekam(jenis, params)
          : jenis === "rekap" || jenis === "penilaian"
            ? await laporanRekap(params, jenis === "penilaian")
            : jenis === "rekam-jejak"
              ? await laporanRekamJejak(params)
              : await laporanNilai(jenis as JenisNilai, params);
  // Semua ekspor memuat blok tanda tangan tanpa gambar.
  const penanda = await penandaLaporan();
  return { ...isi, tanggalCetak: formatTanggal(hariIni()), penanda };
}

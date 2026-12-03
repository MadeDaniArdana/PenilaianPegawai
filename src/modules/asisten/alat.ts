import "server-only";
import { z } from "zod";
import { db } from "@/lib/db";
import { formatTanggal, hariIni, masaKerja } from "@/lib/tanggal";
import { angka, LABEL_PREDIKAT } from "@/modules/penilaian/label";
import { nilaiPeriode, pilihPeriode } from "@/modules/penilaian/queries";
import { jumlahMenungguSatpam, nilaiSatpamPeriode } from "@/modules/satpam/queries";
import { LABEL_JABATAN, LABEL_KOMPETENSI, LABEL_TIM } from "@/modules/satpam/skor";
import { jumlahMenunggu } from "@/modules/validasi/queries";

/**
 * Alat baca-saja untuk asisten. Model hanya memilih alat dan argumen; semua query ditulis di sini, divalidasi zod,
 * dibatasi jumlah barisnya, dan tidak pernah memuat NIK, email, atau telepon.
 */

const JENJANG = ["SMA", "D1", "D2", "D3", "D4", "S1", "S2", "S3"] as const;
const STATUS = ["AKTIF", "NONAKTIF", "RESIGN"] as const;
const KETERANGAN = ["KONTRAK", "TETAP", "MAGANG"] as const;
const VALIDASI = ["DRAF", "MENUNGGU", "DITERIMA", "DITOLAK", "SEMUA"] as const;
const KOMPONEN = ["total", "pendidikan", "pelatihan", "sertifikasi", "prestasi", "organisasi", "kompetensi", "kinerja", "potensi"] as const;
const TINGKAT: Record<string, number> = { SMA: 1, D1: 2, D2: 3, D3: 4, D4: 5, S1: 6, S2: 7, S3: 8 };
const TIM = ["TIM_A", "TIM_B", "TIM_C", "TIM_D"] as const;

/** Enum longgar: huruf besar/kecil dan spasi diabaikan ("tim a" -> TIM_A). */
const pil = <T extends readonly [string, ...string[]]>(v: T) =>
  z.preprocess((x) => {
    const k = typeof x === "string" ? x.trim().toUpperCase().replace(/[\s-]+/g, "_") : x;
    return typeof k === "string" ? (v.find((c) => c.toUpperCase() === k) ?? x) : x;
  }, z.enum(v).optional());
const batas = z.number().int().min(1).max(40).optional();
const teks = z.string().trim().max(100).optional();
const huruf = (s: string) => ({ contains: s, mode: "insensitive" as const });
const BATAS_TEKS = 9000;
const potong = (t: string) => (t.length > BATAS_TEKS ? `${t.slice(0, BATAS_TEKS)}\n...(dipotong, persempit pencarian)` : t);
const daftar = (judul: string, total: number, baris: string[], filter: unknown = {}) => {
  const dipakai = JSON.stringify(Object.fromEntries(Object.entries(filter as Record<string, unknown>).filter(([k, v]) => k !== "batas" && v !== undefined)));
  const saran = total === 0 ? " Kosong. Bila ada filter yang tidak disebut pengguna, ulangi tanpa filter itu." : "";
  const isi = baris.map((b, i) => `${i + 1}. ${b}`).join("\n");
  return potong(`${judul}: ${total} data${baris.length < total ? `, menampilkan ${baris.length}` : ""}. Filter: ${dipakai}.${saran}\n${isi}`);
};
const statusAda = (s?: (typeof VALIDASI)[number]) => (s === "SEMUA" ? undefined : (s ?? "DITERIMA"));

const skema = {
  cari_pegawai: z.object({ nama: teks, jabatan: teks, unit: teks, status: pil(STATUS), keterangan: pil(KETERANGAN), jenjang: pil(JENJANG), institusi: teks, jurusan: teks, urut: pil(["nama", "pendidikan_tertinggi", "pendidikan_terendah"]), batas }),
  rekam_jejak_pegawai: z.object({
    entitas: z.enum(["pendidikan", "pelatihan", "prestasi", "organisasi"]),
    nama: teks, unit: teks, q: teks, jenjang: pil(JENJANG), tahun: z.number().int().optional(),
    level: pil(["LOKAL", "REGIONAL", "NASIONAL", "INTERNASIONAL"]), hasil: pil(["JUARA", "PESERTA"]),
    peran: pil(["KETUA", "WAKIL", "SEKRETARIS", "BENDAHARA", "KOORDINATOR", "ANGGOTA"]),
    kategori: pil(["INTERNAL", "EKSTERNAL", "SERTIFIKASI_KOMPETENSI"]),
    status: pil(VALIDASI), batas,
  }),
  nilai_pegawai: z.object({ periode: teks, nama: teks, unit: teks, berdasarkan: pil(KOMPONEN), urut: pil(["tertinggi", "terendah", "nama"]), batas }),
  cari_satpam: z.object({ nama: teks, tim: pil(TIM), jabatan: pil(["PJ_WILAYAH", "ANGGOTA"]), status: pil(STATUS), batas }),
  rekam_jejak_satpam: z.object({
    entitas: z.enum(["pendidikan", "kompetensi"]), nama: teks, q: teks, jenjang: pil(JENJANG),
    jenis: pil(["TES_FISIK", "BELA_DIRI", "DRIVER", "AZAN", "KELISTRIKAN"]), status: pil(VALIDASI), batas,
  }),
  nilai_satpam: z.object({ periode: teks, nama: teks, tim: pil(TIM), urut: pil(["tertinggi", "terendah", "nama"]), batas }),
  ringkasan: z.object({}),
};
type Nama = keyof typeof skema;

const param = (properties: Record<string, unknown>, wajib: string[] = []) => ({ type: "object", properties, required: wajib });
const s = (d: string) => ({ type: "string", description: `OPSIONAL, kosongkan bila tidak disebut pengguna. ${d}` });
const n = (d: string) => ({ type: "integer", description: `OPSIONAL, hilangkan bila tidak disebut pengguna. ${d}` });
const e = (v: readonly string[], d = "") => ({ type: "string", description: `OPSIONAL, kosongkan bila tidak disebut pengguna. Nilai: ${v.join(", ")}. ${d}`.trim() });

export const ALAT = [
  ["cari_pegawai", "Cari/daftar pegawai (dosen dan tendik) menurut nama, jabatan, unit kerja, status, keterangan (kontrak/tetap/magang), atau pendidikan (jenjang, institusi, jurusan). Mis. 'siapa lulusan S3', 'pegawai di FEB'.", param({ nama: s("sebagian nama"), jabatan: s("sebagian jabatan"), unit: s("sebagian nama unit kerja"), status: e(STATUS), keterangan: e(KETERANGAN), jenjang: e(JENJANG, "jenjang pendidikan yang pernah ditempuh"), institusi: s("sebagian nama institusi"), jurusan: s("sebagian jurusan"), urut: e(["nama", "pendidikan_tertinggi", "pendidikan_terendah"], "pendidikan_terendah = pegawai dengan jenjang tertinggi paling rendah (mis. SMA) lebih dulu"), batas: n("maks. baris, bawaan 15") })],
  ["rekam_jejak_pegawai", "Rekam jejak pegawai: pendidikan, pelatihan, prestasi, atau organisasi. Bisa untuk satu pegawai (nama) atau semua pegawai dengan filter. Bawaan hanya data berstatus DITERIMA.", param({ entitas: e(["pendidikan", "pelatihan", "prestasi", "organisasi"]), nama: s("sebagian nama pegawai"), unit: s("sebagian unit kerja"), q: s("kata kunci pada jurusan/institusi (pendidikan), nama/jenis/lembaga (pelatihan), nama (prestasi, organisasi)"), jenjang: e(JENJANG), tahun: n("tahun lulus/prestasi/organisasi atau tahun mulai pelatihan"), level: e(["LOKAL", "REGIONAL", "NASIONAL", "INTERNASIONAL"]), hasil: e(["JUARA", "PESERTA"]), peran: e(["KETUA", "WAKIL", "SEKRETARIS", "BENDAHARA", "KOORDINATOR", "ANGGOTA"]), kategori: e(["INTERNAL", "EKSTERNAL", "SERTIFIKASI_KOMPETENSI"]), status: e(VALIDASI, "SEMUA untuk semua status"), batas: n("maks. baris, bawaan 15") }, ["entitas"])],
  ["nilai_pegawai", "Nilai penilaian pegawai pada satu periode: nilai pendidikan, pelatihan, sertifikasi, prestasi, organisasi, kompetensi, kinerja, potensi, total, dan predikat (sama seperti menu Rekap Nilai/Evaluasi). Bisa diurutkan menurut komponen tertentu (berdasarkan) dari tertinggi/terendah. Periode kosong = periode aktif.", param({ periode: s("mis. '2026/2027 Ganjil'"), nama: s("sebagian nama"), unit: s("sebagian unit kerja"), berdasarkan: e(KOMPONEN, "komponen untuk mengurutkan; bawaan total"), urut: e(["tertinggi", "terendah", "nama"]), batas: n("maks. baris, bawaan 15") })],
  ["cari_satpam", "Cari/daftar satpam menurut nama, tim, jabatan (PJ_WILAYAH/ANGGOTA), atau status.", param({ nama: s("sebagian nama"), tim: e(TIM), jabatan: e(["PJ_WILAYAH", "ANGGOTA"]), status: e(STATUS), batas: n("maks. baris, bawaan 15") })],
  ["rekam_jejak_satpam", "Rekam jejak satpam: pendidikan atau kompetensi (Tes Fisik, Bela Diri, Driver, Azan, Kelistrikan). Bawaan hanya data DITERIMA.", param({ entitas: e(["pendidikan", "kompetensi"]), nama: s("sebagian nama satpam"), q: s("kata kunci jurusan/institusi atau keterangan kompetensi"), jenjang: e(JENJANG), jenis: e(["TES_FISIK", "BELA_DIRI", "DRIVER", "AZAN", "KELISTRIKAN"]), status: e(VALIDASI), batas: n("maks. baris, bawaan 15") }, ["entitas"])],
  ["nilai_satpam", "Nilai satpam pada satu periode (tes fisik, bela diri, driver, azan, kelistrikan, total, predikat), dengan urutan tertinggi/terendah. Periode kosong = periode aktif.", param({ periode: s("mis. '2026/2027 Ganjil'"), nama: s("sebagian nama"), tim: e(TIM), urut: e(["tertinggi", "terendah", "nama"]), batas: n("maks. baris, bawaan 15") })],
  ["ringkasan", "Ringkasan jumlah: pegawai per unit kerja, status, keterangan; satpam per tim; data menunggu validasi; daftar periode.", param({})],
].map(([name, description, parameters]) => ({ type: "function" as const, function: { name: name as string, description: description as string, parameters } }));

/** Periode menurut teks (mis. "2026/2027 Ganjil"), atau yang aktif bila kosong/tidak cocok. */
async function periodeDari(teksPeriode?: string) {
  const dasar = await pilihPeriode(undefined, true);
  const cocok = teksPeriode ? dasar.pilihan.find((p) => p.label.toLowerCase().includes(teksPeriode.toLowerCase())) : undefined;
  return cocok ? (await pilihPeriode(cocok.id, true)).periode : dasar.periode;
}

const labelPeriode = (p: { tahunAkademik: string; semester: string } | null) => (p ? `${p.tahunAkademik} ${p.semester}` : "belum ada periode");

async function jalankanAlat(nama: Nama, mentah: unknown): Promise<string> {
  // Model sering mengisi semua parameter dengan nilai kosong/0; itu berarti "tidak dipakai".
  const bersih = Object.fromEntries(Object.entries((mentah ?? {}) as Record<string, unknown>).filter(([, v]) => v !== "" && v !== 0 && v !== null && v !== undefined));
  const a = skema[nama].parse(bersih) as never as Record<string, never>;
  const lim = (a.batas as number | undefined) ?? 15;
  const daftarF = (judul: string, total: number, baris: string[]) => daftar(judul, total, baris, a);

  if (nama === "cari_pegawai") {
    const pend = a.jenjang || a.institusi || a.jurusan;
    const where = {
      dihapusPada: null,
      nama: a.nama ? huruf(a.nama) : undefined,
      jabatan: a.jabatan ? huruf(a.jabatan) : undefined,
      unitKerja: a.unit ? { nama: huruf(a.unit) } : undefined,
      status: a.status, keterangan: a.keterangan,
      pendidikan: pend ? { some: { status: "DITERIMA" as const, jenjang: a.jenjang, institusi: a.institusi ? huruf(a.institusi) : undefined, jurusan: a.jurusan ? huruf(a.jurusan) : undefined } } : undefined,
    };
    const urutPend = a.urut as string | undefined;
    const [rows0, total] = await Promise.all([
      db.pegawai.findMany({ where, take: urutPend && urutPend !== "nama" ? 500 : lim, orderBy: { nama: "asc" }, include: { unitKerja: { select: { nama: true } }, pendidikan: { where: { status: "DITERIMA" }, orderBy: { tahunLulus: "asc" } } } }),
      db.pegawai.count({ where }),
    ]);
    const sekarang = hariIni();
    const tinggi = (p: (typeof rows0)[number]) => Math.max(0, ...p.pendidikan.map((x) => TINGKAT[x.jenjang] ?? 0));
    const rows = urutPend === "pendidikan_tertinggi" ? [...rows0].sort((x, y) => tinggi(y) - tinggi(x)).slice(0, lim) : urutPend === "pendidikan_terendah" ? [...rows0].sort((x, y) => tinggi(x) - tinggi(y)).slice(0, lim) : rows0;
    const tertinggi = (p: (typeof rows0)[number]) => p.pendidikan.length ? Object.keys(TINGKAT).find((k) => TINGKAT[k] === tinggi(p)) : "belum ada data";
    return daftarF("Pegawai", total, rows.map((p) => `${p.nama} | ${p.jabatan} | ${p.unitKerja.nama} | ${p.status}${p.keterangan ? `/${p.keterangan}` : ""} | mulai ${formatTanggal(p.mulaiKerja)} (${masaKerja(p.mulaiKerja, sekarang)}) | pendidikan tertinggi: ${tertinggi(p)} | semua pendidikan: ${p.pendidikan.map((x) => `${x.jenjang} ${x.jurusan} ${x.institusi} ${x.tahunLulus}`).join("; ") || "-"}`));
  }

  if (nama === "rekam_jejak_pegawai") {
    const pegawai = { dihapusPada: null, nama: a.nama ? huruf(a.nama) : undefined, unitKerja: a.unit ? { nama: huruf(a.unit) } : undefined };
    const dasar = { pegawai, status: statusAda(a.status as never) as never };
    const sertakan = { pegawai: { select: { nama: true, unitKerja: { select: { nama: true } } } } };
    const q = a.q as string | undefined;
    const pemilik = (x: { pegawai: { nama: string; unitKerja: { nama: string } } }) => `${x.pegawai.nama} (${x.pegawai.unitKerja.nama})`;
    if (a.entitas === ("pendidikan" as never)) {
      const where = { ...dasar, jenjang: a.jenjang, tahunLulus: a.tahun, OR: q ? [{ jurusan: huruf(q) }, { institusi: huruf(q) }] : undefined };
      const [rows, total] = await Promise.all([db.pendidikan.findMany({ where, take: lim, include: sertakan, orderBy: { tahunLulus: "desc" } }), db.pendidikan.count({ where })]);
      return daftarF("Pendidikan", total, rows.map((x) => `${pemilik(x)}: ${x.jenjang} ${x.jurusan}, ${x.institusi}, lulus ${x.tahunLulus} [${x.status}]`));
    }
    if (a.entitas === ("pelatihan" as never)) {
      const where = {
        ...dasar, level: a.level, kategori: a.kategori,
        tanggalMulai: a.tahun ? { gte: new Date(`${a.tahun}-01-01`), lt: new Date(`${(a.tahun as number) + 1}-01-01`) } : undefined,
        OR: q ? [{ nama: huruf(q) }, { jenis: huruf(q) }, { lembaga: huruf(q) }] : undefined,
      };
      const [rows, total] = await Promise.all([db.pelatihan.findMany({ where, take: lim, include: sertakan, orderBy: { tanggalMulai: "desc" } }), db.pelatihan.count({ where })]);
      return daftarF("Pelatihan", total, rows.map((x) => `${pemilik(x)}: ${x.nama} (${x.jenis}) oleh ${x.lembaga}, ${x.kategori}, level ${x.level}, ${formatTanggal(x.tanggalMulai)} [${x.status}]`));
    }
    if (a.entitas === ("prestasi" as never)) {
      const where = { ...dasar, level: a.level, hasil: a.hasil, tahun: a.tahun, nama: q ? huruf(q) : undefined };
      const [rows, total] = await Promise.all([db.prestasi.findMany({ where, take: lim, include: sertakan, orderBy: { tahun: "desc" } }), db.prestasi.count({ where })]);
      return daftarF("Prestasi", total, rows.map((x) => `${pemilik(x)}: ${x.nama}, ${x.hasil}, level ${x.level}, ${x.tahun} [${x.status}]`));
    }
    const where = { ...dasar, peran: a.peran, tahun: a.tahun, nama: q ? huruf(q) : undefined };
    const [rows, total] = await Promise.all([db.organisasi.findMany({ where, take: lim, include: sertakan, orderBy: { tahun: "desc" } }), db.organisasi.count({ where })]);
    return daftarF("Organisasi", total, rows.map((x) => `${pemilik(x)}: ${x.nama} sebagai ${x.peran}, ${x.tahun} [${x.status}]`));
  }

  if (nama === "nilai_pegawai") {
    const periode = await periodeDari(a.periode);
    if (!periode) return "Belum ada periode.";
    let rows = await nilaiPeriode(periode);
    if (a.nama) rows = rows.filter((r) => r.nama.toLowerCase().includes((a.nama as string).toLowerCase()));
    if (a.unit) rows = rows.filter((r) => r.unitKerja.toLowerCase().includes((a.unit as string).toLowerCase()));
    const urut = (a.urut as string | undefined) ?? "tertinggi";
    const kolom = { total: "total", pendidikan: "nilaiPendidikan", pelatihan: "nilaiPelatihan", sertifikasi: "nilaiSertifikasi", prestasi: "nilaiPrestasi", organisasi: "nilaiOrganisasi", kompetensi: "nilaiKompetensi", kinerja: "nilaiKinerja", potensi: "potensi" } as const;
    const k = kolom[((a.berdasarkan as string | undefined) ?? "total") as keyof typeof kolom] ?? "total";
    rows = [...rows].sort((x, y) => (urut === "nama" ? x.nama.localeCompare(y.nama, "id") : urut === "terendah" ? x[k] - y[k] : y[k] - x[k]));
    return daftarF(`Nilai pegawai periode ${labelPeriode(periode)}, diurutkan menurut ${k}`, rows.length, rows.slice(0, lim).map((r) => `${r.nama} | ${r.jabatan} | ${r.unitKerja} | pendidikan ${angka(r.nilaiPendidikan)} | pelatihan ${angka(r.nilaiPelatihan)} | sertifikasi ${angka(r.nilaiSertifikasi)} | prestasi ${angka(r.nilaiPrestasi)} | organisasi ${angka(r.nilaiOrganisasi)} | kompetensi ${angka(r.nilaiKompetensi)} | kinerja ${r.adaKinerja ? angka(r.nilaiKinerja) : "belum diinput"} | kedisiplinan ${angka(r.nilaiKedisiplinan)} | potensi ${angka(r.potensi)} | total ${angka(r.total)} | ${LABEL_PREDIKAT[r.predikat]}`));
  }

  if (nama === "cari_satpam") {
    const where = { dihapusPada: null, nama: a.nama ? huruf(a.nama) : undefined, tim: a.tim, jabatan: a.jabatan, status: a.status };
    const [rows, total] = await Promise.all([db.satpam.findMany({ where, take: lim, orderBy: [{ tim: "asc" }, { nama: "asc" }] }), db.satpam.count({ where })]);
    const sekarang = hariIni();
    return daftarF("Satpam", total, rows.map((x) => `${x.nama} | ${LABEL_JABATAN[x.jabatan]} | ${LABEL_TIM[x.tim]} | ${x.status} | mulai ${formatTanggal(x.mulaiKerja)} (${masaKerja(x.mulaiKerja, sekarang)})`));
  }

  if (nama === "rekam_jejak_satpam") {
    const q = a.q as string | undefined;
    const dasar = { satpam: { dihapusPada: null, nama: a.nama ? huruf(a.nama) : undefined }, status: statusAda(a.status as never) as never };
    const sertakan = { satpam: { select: { nama: true, tim: true } } };
    if (a.entitas === ("pendidikan" as never)) {
      const where = { ...dasar, jenjang: a.jenjang, OR: q ? [{ jurusan: huruf(q) }, { institusi: huruf(q) }] : undefined };
      const [rows, total] = await Promise.all([db.pendidikanSatpam.findMany({ where, take: lim, include: sertakan }), db.pendidikanSatpam.count({ where })]);
      return daftarF("Pendidikan satpam", total, rows.map((x) => `${x.satpam.nama} (${LABEL_TIM[x.satpam.tim]}): ${x.jenjang} ${x.jurusan}, ${x.institusi}, lulus ${x.tahunLulus} [${x.status}]`));
    }
    const where = { ...dasar, jenis: a.jenis, keterangan: q ? huruf(q) : undefined };
    const [rows, total] = await Promise.all([db.kompetensiSatpam.findMany({ where, take: lim, include: sertakan }), db.kompetensiSatpam.count({ where })]);
    return daftarF("Kompetensi satpam", total, rows.map((x) => `${x.satpam.nama} (${LABEL_TIM[x.satpam.tim]}): ${LABEL_KOMPETENSI[x.jenis]} - ${x.keterangan} [${x.status}]`));
  }

  if (nama === "nilai_satpam") {
    const periode = await periodeDari(a.periode);
    if (!periode) return "Belum ada periode.";
    let rows = (await nilaiSatpamPeriode(periode.id)).filter((r) => r.adaKinerja);
    if (a.nama) rows = rows.filter((r) => r.nama.toLowerCase().includes((a.nama as string).toLowerCase()));
    if (a.tim) rows = rows.filter((r) => r.tim === a.tim);
    const urut = (a.urut as string | undefined) ?? "tertinggi";
    rows = [...rows].sort((x, y) => (urut === "nama" ? x.nama.localeCompare(y.nama, "id") : urut === "terendah" ? x.total - y.total : y.total - x.total));
    return daftarF(`Nilai satpam periode ${labelPeriode(periode)}`, rows.length, rows.slice(0, lim).map((r) => `${r.nama} | ${LABEL_TIM[r.tim]} | tes fisik ${angka(r.fisik.skor)} | bela diri ${angka(r.beladiri)} | driver ${angka(r.driver)} | azan ${angka(r.adzan)} | kelistrikan ${angka(r.kelistrikan)} | pendidikan ${angka(r.pendidikan)} | kompetensi ${angka(r.kompetensi)} | kinerja ${angka(r.kinerja)} | kedisiplinan ${angka(r.kedisiplinan)} | total ${angka(r.total)} | ${LABEL_PREDIKAT[r.predikat]}`));
  }

  // ringkasan
  const [unit, status, ket, tim, periode, mp, ms] = await Promise.all([
    db.unitKerja.findMany({ select: { nama: true, _count: { select: { pegawai: { where: { dihapusPada: null, status: "AKTIF" } } } } }, orderBy: { nama: "asc" } }),
    db.pegawai.groupBy({ by: ["status"], where: { dihapusPada: null }, _count: true }),
    db.pegawai.groupBy({ by: ["keterangan"], where: { dihapusPada: null, status: "AKTIF" }, _count: true }),
    db.satpam.groupBy({ by: ["tim"], where: { dihapusPada: null, status: "AKTIF" }, _count: true }),
    pilihPeriode(undefined, true),
    jumlahMenunggu(),
    jumlahMenungguSatpam(),
  ]);
  return potong(
    [
      `Pegawai per status: ${status.map((x) => `${x.status} ${x._count}`).join(", ")}.`,
      `Pegawai aktif per keterangan: ${ket.map((x) => `${x.keterangan ?? "tanpa keterangan"} ${x._count}`).join(", ")}.`,
      `Pegawai aktif per unit kerja: ${unit.map((x) => `${x.nama} ${x._count.pegawai}`).join("; ")}.`,
      `Satpam aktif per tim: ${tim.map((x) => `${LABEL_TIM[x.tim]} ${x._count}`).join("; ")}.`,
      `Menunggu validasi: ${mp} data pegawai, ${ms} data satpam.`,
      `Periode: ${periode.pilihan.map((p) => p.label).join("; ") || "belum ada"}. Dipakai bawaan: ${periode.nama || "-"}.`,
    ].join("\n"),
  );
}

/** Dipanggil dari loop asisten. Galat apa pun menjadi teks agar model bisa memperbaiki argumennya. */
export async function eksekusiAlat(nama: string, argumenJson: string): Promise<string> {
  if (!(nama in skema)) return `Alat ${nama} tidak ada.`;
  try {
    return await jalankanAlat(nama as Nama, argumenJson ? JSON.parse(argumenJson) : {});
  } catch (err) {
    return `Galat: argumen tidak valid atau pencarian gagal (${err instanceof z.ZodError ? err.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join(", ") : "kesalahan server"}).`;
  }
}

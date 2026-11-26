// Ekspor berkop, filter, hak akses, dan batas waktu 500 baris.
import ExcelJS from "exceljs";
import { beforeAll, describe, expect, it, vi } from "vitest";

const sesi = vi.hoisted(() => ({ nilai: null as null | { uid: string; sidik: string } }));

vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NOT_FOUND");
  },
  redirect: (url: string) => {
    throw new Error(`REDIRECT ${url}`);
  },
}));
vi.mock("@/lib/auth", () => ({ auth: async () => sesi.nilai, sidikSandi: (h: string) => h.slice(-16) }));

import { GET } from "@/app/api/ekspor/[jenis]/route";
import { db } from "@/lib/db";
import { susunLaporan } from "@/modules/laporan/service";
import { daftarPegawai } from "@/modules/pegawai/queries";
import { filterSchema } from "@/modules/pegawai/schema";
import { susunMatriks } from "@/modules/talent-pool/matriks";
import type { BarisNilai } from "@/modules/penilaian/queries";

let admin: string;
let pegawaiUser: string;
const id: string[] = [];

async function masuk(userId: string) {
  const u = await db.user.findUniqueOrThrow({ where: { id: userId } });
  sesi.nilai = { uid: u.id, sidik: u.passwordHash.slice(-16) };
}
const minta = (jenis: string, query: string) =>
  GET(new Request(`http://x/api/ekspor/${jenis}?${query}`), { params: Promise.resolve({ jenis }) });

async function lembar(res: Response) {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(await res.arrayBuffer());
  return wb.worksheets[0];
}

beforeAll(async () => {
  if (!new URL(process.env.DATABASE_URL!).pathname.endsWith("_tes")) throw new Error("Hanya untuk database _tes");
  const tabel = await db.$queryRaw<{ tablename: string }[]>`
    SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'`;
  await db.$executeRawUnsafe(`TRUNCATE ${tabel.map((t) => `"${t.tablename}"`).join(", ")} CASCADE`);

  admin = (
    await db.user.create({
      data: { email: "kp@uti.test", passwordHash: "x".repeat(40), peran: "KEPEGAWAIAN", wajibGantiSandi: false },
    })
  ).id;
  await db.konfigurasiPenilaian.create({ data: {} }); // selalu ada di aplikasi (dibuat seed)
  const ftik = (await db.unitKerja.create({ data: { nama: "FTIK", jenis: "FAKULTAS" } })).id;
  const pustik = (await db.unitKerja.create({ data: { nama: "PusTik", jenis: "UPT_PUSAT" } })).id;

  // 1000 pegawai: 500 fakultas, 500 UPT (batas kinerja PRD)
  const rows = await db.pegawai.createManyAndReturn({
    data: Array.from({ length: 1000 }, (_, i) => ({
      nik: `N${String(i).padStart(4, "0")}`,
      nama: `Pegawai ${String(i).padStart(4, "0")}`,
      jabatan: "Staf",
      unitKerjaId: i < 500 ? ftik : pustik,
      mulaiKerja: new Date("2020-01-01"),
      email: `p${i}@uti.test`,
    })),
    select: { id: true, nik: true },
  });
  id.push(...rows.sort((a, b) => a.nik.localeCompare(b.nik)).map((r) => r.id));

  const latih = { jenis: "Pelayanan", lembaga: "LLDIKTI", level: "NASIONAL" as const, tanggalMulai: new Date("2026-03-01") };
  await db.pelatihan.createMany({
    data: [
      ...id.slice(0, 500).map((pegawaiId) => ({ ...latih, pegawaiId, nama: "=HYPERLINK(1)", kategori: "EKSTERNAL" as const, status: "DITERIMA" as const })),
      { ...latih, pegawaiId: id[0], nama: "Sertifikasi A", kategori: "SERTIFIKASI_KOMPETENSI", status: "DITERIMA" },
      { ...latih, pegawaiId: id[999], nama: "Sertifikasi B", kategori: "SERTIFIKASI_KOMPETENSI", status: "DITERIMA" },
      { ...latih, pegawaiId: id[0], nama: "Belum divalidasi", kategori: "INTERNAL", status: "MENUNGGU" },
    ],
  });
  pegawaiUser = (
    await db.user.create({
      data: { email: "p0@uti.test", passwordHash: "y".repeat(40), peran: "PEGAWAI", pegawaiId: id[0], wajibGantiSandi: false },
    })
  ).id;
});

describe("ekspor", () => {
  it("Excel: kop tiga baris, header beku berfilter, filter jenis unit dipakai", async () => {
    await masuk(admin);
    const ws = await lembar(await minta("pegawai", "format=xlsx&jenis=UPT_PUSAT"));
    expect(ws.getCell("A1").text).toContain("Universitas Teknokrat Indonesia");
    expect(ws.getCell("A2").text).toContain("Data Pegawai");
    expect(ws.getCell("A3").text).toBe("Filter: Jenis unit: UPT/Pusat");
    expect(ws.getCell("B4").text).toBe("NIK");
    // Judul unit di baris 5, 500 pegawai di baris 6-505; data pegawai tidak bertanda tangan.
    expect(ws.getCell("A5").value).toBe("Unit Kerja: PusTik");
    expect(ws.getCell("B505").value).toBeTruthy();
    expect(ws.rowCount).toBe(505);
    expect(ws.views[0]).toMatchObject({ state: "frozen", ySplit: 4 });
    expect(ws.autoFilter).toBeTruthy();
  });

  it("pelatihan: hanya Diterima, filter kategori dan jenis unit, satu baris per orang", async () => {
    const semua = await susunLaporan("pelatihan", {});
    expect(semua.baris).toHaveLength(504); // 502 data + 2 judul unit
    expect(semua.bagian!.map((i) => semua.baris[i][0])).toEqual(["Unit Kerja: FTIK", "Unit Kerja: PusTik"]);
    expect(semua.baris.some((b) => b[1] === "Belum divalidasi")).toBe(false);
    // 500 peserta pelatihan yang sama = satu kelompok: nomor dan data pelatihannya sama, pesertanya berderet.
    const sama = semua.baris.filter((b) => b[1] === "=HYPERLINK(1)");
    expect(new Set(sama.map((b) => b.slice(0, semua.gabung).join())).size).toBe(1);
    expect(sama[1][7]).toBe("2. Pegawai 0001");
    const f = await susunLaporan("pelatihan", { kategori: "SERTIFIKASI_KOMPETENSI", jenisUnit: "FAKULTAS" });
    expect(f.baris.map((b) => [b[1], b[7]])).toEqual([["", ""], ["Sertifikasi A", "Pegawai 0000"]]);
    expect(f.filter).toBe("Kategori: Sertifikasi Kompetensi; Jenis unit: Fakultas");
  });

  it("menu rekam jejak dan penilaian bisa diekspor PDF dan Excel, khusus Kepegawaian", async () => {
    const jenis = ["pendidikan", "prestasi", "organisasi", "kinerja", "penilaian", "kompetensi", "rekap", "rekam-jejak"];
    await masuk(admin);
    for (const j of jenis) {
      for (const format of ["pdf", "xlsx"]) {
        const res = await minta(j, `format=${format}`);
        expect(res.status, `${j}.${format}`).toBe(200);
        const isi = Buffer.from(await res.arrayBuffer());
        expect(isi.subarray(0, 2).toString("latin1")).toBe(format === "pdf" ? "%P" : "PK");
      }
    }
    await masuk(pegawaiUser);
    for (const j of jenis) await expect(minta(j, "format=xlsx")).rejects.toThrow("NOT_FOUND");
  }, 120_000); // rekam jejak 1.000 pegawai uji berhalaman banyak

  it("tanda tangan hanya di rekam jejak pegawai, kinerja, evaluasi, kompetensi, dan rekap", async () => {
    for (const j of ["rekam-jejak", "kinerja", "penilaian", "kompetensi", "rekap"] as const) {
      expect((await susunLaporan(j, {})).penanda, j).toHaveLength(2);
    }
    for (const j of ["pegawai", "pelatihan", "pendidikan", "prestasi", "organisasi"] as const) {
      expect((await susunLaporan(j, {})).penanda, j).toHaveLength(0);
    }
  });

  it("rekam jejak pegawai: satu baris per pegawai, daftar bernomor, hanya Diterima", async () => {
    const { baris, kolom } = await susunLaporan("rekam-jejak", { q: "Pegawai 0000" });
    expect(baris).toHaveLength(2); // judul unit + satu pegawai
    expect(baris[1]).toHaveLength(kolom.length);
    const isi = (grup: string, label: string) => baris[1][kolom.findIndex((c) => c.grup === grup && c.label === label)];
    expect(isi("Pelatihan", "Nasional")).toBe("1. =HYPERLINK(1) (2026)");
    expect(isi("Sertifikasi Profesi", "Skema")).toBe("1. Sertifikasi A (2026)");
    expect(isi("Pelatihan", "Lokal")).toBe("-");
    expect(baris[1].join()).not.toContain("Belum divalidasi");
  });

  it("teks yang mirip rumus tetap teks di Excel", async () => {
    await masuk(admin);
    const ws = await lembar(await minta("pelatihan", "format=xlsx&q=HYPERLINK"));
    expect(ws.getCell("B6").value).toBe("=HYPERLINK(1)");
    expect(ws.getCell("B6").formula).toBeUndefined();
  });

  it("PDF dan Excel 500 baris selesai di bawah 10 detik", async () => {
    await masuk(admin);
    for (const format of ["pdf", "xlsx"]) {
      const mulai = Date.now();
      const res = await minta("pegawai", `format=${format}&jenis=FAKULTAS`);
      const isi = Buffer.from(await res.arrayBuffer());
      expect(Date.now() - mulai).toBeLessThan(10_000);
      expect(isi.subarray(0, 4).toString("latin1")).toBe(format === "pdf" ? "%PDF" : "PK\u0003\u0004");
      expect(res.headers.get("content-disposition")).toContain("attachment");
    }
  });

  it("daftar 1000 pegawai tampil di bawah 2 detik", async () => {
    const mulai = Date.now();
    const { total, rows } = await daftarPegawai(filterSchema.parse({ sort: "unit" }));
    expect(Date.now() - mulai).toBeLessThan(2000);
    expect([total, rows.length]).toEqual([1000, 25]);
  });

  it("pegawai hanya mendapat pelatihannya sendiri; daftar pegawai tertutup", async () => {
    await masuk(pegawaiUser);
    const ws = await lembar(await minta("pelatihan", `format=xlsx&pegawaiId=${id[999]}&q=Sertifikasi`));
    expect(ws.getCell("B6").value).toBeFalsy(); // satu baris data saja
    expect(ws.getImages()).toHaveLength(0); // unduhan pegawai tanpa gambar tanda tangan
    expect(ws.getCell("H5").text).toBe("Pegawai 0000");
    await expect(minta("pegawai", "format=xlsx")).rejects.toThrow("NOT_FOUND");
    await expect(minta("rahasia", "format=xlsx")).rejects.toThrow("NOT_FOUND");
  });
});

describe("talent pool", () => {
  it("menempatkan menurut potensi dan kinerja; tanpa kinerja dilewati", () => {
    const baris = (tingkatPotensi: string, tingkatKinerja: string, adaKinerja = true) =>
      ({ tingkatPotensi, tingkatKinerja, adaKinerja }) as BarisNilai;
    const m = susunMatriks([baris("CUKUP", "SANGAT_TINGGI"), baris("KURANG", "RENDAH", false)]);
    expect(m[1][3]).toHaveLength(1);
    expect(m.flat(2)).toHaveLength(1);
  });
});

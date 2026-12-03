// Tes terhadap PostgreSQL sungguhan. Yang di-mock hanya lapisan Next dan pembacaan cookie sesi.
import ExcelJS from "exceljs";
import { AuthError } from "next-auth";
import { beforeAll, describe, expect, it, vi } from "vitest";

const sesi = vi.hoisted(() => ({ nilai: null as null | { uid: string; sidik: string } }));

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
vi.mock("next/headers", () => ({ headers: async () => new Headers() }));
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NOT_FOUND");
  },
  redirect: (url: string) => {
    throw new Error(`REDIRECT ${url}`);
  },
}));
vi.mock("next-auth", () => ({
  AuthError: class extends Error {
    constructor(readonly type: string) {
      super(type);
    }
  },
}));
vi.mock("@/lib/auth", () => ({
  auth: async () => sesi.nilai,
  signIn: vi.fn(),
  signOut: vi.fn(),
  sidikSandi: (h: string) => h.slice(-16),
}));

import { GET as unduhTemplat } from "@/app/api/impor/templat/route";
import { signIn } from "@/lib/auth";
import { cariAkun } from "@/lib/cari-akun";
import { db } from "@/lib/db";
import { cocokSandi } from "@/lib/password";
import { requirePegawai, requireRole, sesiSekarang } from "@/lib/rbac";
import { masukAction, resetSandiAction } from "@/modules/akun/actions";
import { gantiSandi } from "@/modules/akun/service";
import * as aksiPegawai from "@/modules/pegawai/actions";
import { bacaImpor, KOLOM_IMPOR, simpanImpor } from "@/modules/pegawai/impor";
import { daftarPegawai, profilPegawai } from "@/modules/pegawai/queries";
import { filterSchema, pegawaiSchema, type PegawaiInput } from "@/modules/pegawai/schema";
import { hapusPegawai, tambahPegawai, ubahPegawai, ubahStatus } from "@/modules/pegawai/service";
import { aktifkanPeriodeAction, simpanPeriodeAction } from "@/modules/periode/actions";
import { periodeSchema } from "@/modules/periode/schema";
import { aktifkanPeriode, buatPeriode, ubahPeriode } from "@/modules/periode/service";
import { simpanUnitAction } from "@/modules/unit-kerja/actions";

let admin: string;
let unit: string;

async function masukSebagai(userId: string) {
  const u = await db.user.findUniqueOrThrow({ where: { id: userId } });
  sesi.nilai = { uid: u.id, sidik: u.passwordHash.slice(-16) };
}

const isian = (n: number, ubah: Record<string, string> = {}) =>
  ({
  nik: `NIK${n}`,
  nitk: "",
  nama: `Pegawai ${n}`,
  jabatan: "Staf TU, FTIK",
  unitKerjaId: unit,
  mulaiKerja: "01/02/2020",
  email: `p${n}@uti.test`,
  telepon: "",
  keterangan: "TETAP",
  status: "AKTIF",
  ...ubah,
  }) as PegawaiInput;
const data = (n: number, ubah: Record<string, string> = {}) => pegawaiSchema.parse(isian(n, ubah));
const akunDari = (pegawaiId: string) => db.user.findUniqueOrThrow({ where: { pegawaiId } });

beforeAll(async () => {
  if (!new URL(process.env.DATABASE_URL!).pathname.endsWith("_tes")) throw new Error("Hanya untuk database _tes");
  const tabel = await db.$queryRaw<{ tablename: string }[]>`
    SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'`;
  await db.$executeRawUnsafe(`TRUNCATE ${tabel.map((t) => `"${t.tablename}"`).join(", ")} CASCADE`);
  admin = (await db.user.create({ data: { email: "kp@uti.test", passwordHash: "x".repeat(40), peran: "KEPEGAWAIAN", wajibGantiSandi: false } })).id;
  unit = (await db.unitKerja.create({ data: { nama: "FTIK", jenis: "FAKULTAS" } })).id;
});

describe("otorisasi", () => {
  let a: string;
  let b: string;

  beforeAll(async () => {
    a = (await tambahPegawai(data(1), admin)).id;
    b = (await tambahPegawai(data(2), admin)).id;
  });

  it("tanpa sesi diarahkan ke login", async () => {
    sesi.nilai = null;
    await expect(requireRole("KEPEGAWAIAN")).rejects.toThrow("REDIRECT /login");
  });

  it("login pertama dipaksa ganti kata sandi", async () => {
    await masukSebagai((await akunDari(a)).id);
    await expect(requirePegawai()).rejects.toThrow("REDIRECT /ganti-sandi");
  });

  it("pegawai A hanya mendapat datanya sendiri dan tidak bisa menyentuh data B", async () => {
    await db.user.update({ where: { pegawaiId: a }, data: { wajibGantiSandi: false } });
    await masukSebagai((await akunDari(a)).id);

    const s = await requirePegawai();
    expect(s.pegawaiId).toBe(a);
    expect((await profilPegawai(s.pegawaiId))?.nik).toBe("NIK1");

    const form = new FormData();
    const percobaan = [
      () => requireRole("KEPEGAWAIAN"),
      () => aksiPegawai.tambahPegawaiAction(isian(9)),
      () => aksiPegawai.ubahPegawaiAction(b, isian(2, { nama: "Diretas" })),
      () => aksiPegawai.ubahStatusAction(b, "RESIGN"),
      () => aksiPegawai.hapusPegawaiAction(b),
      () => aksiPegawai.pratinjauImporAction(form),
      () => aksiPegawai.simpanImporAction(form),
      () => resetSandiAction(b),
      () => simpanPeriodeAction(null, { tahunAkademik: "2030/2031", semester: "GANJIL", mulai: "01/09/2030", selesai: "01/02/2031" }),
      () => aktifkanPeriodeAction(b),
      () => simpanUnitAction(null, { nama: "Palsu", jenis: "LEMBAGA" }),
      () => unduhTemplat(),
    ];
    for (const coba of percobaan) await expect(coba()).rejects.toThrow("NOT_FOUND");

    const dataB = await db.pegawai.findUniqueOrThrow({ where: { id: b } });
    expect(dataB).toMatchObject({ nama: "Pegawai 2", status: "AKTIF", dihapusPada: null });
    expect(await db.pegawai.count()).toBe(2);
  });

  it("ganti kata sandi membatalkan sesi lama", async () => {
    const u = await akunDari(a);
    await db.user.update({ where: { id: u.id }, data: { passwordHash: (await import("@/lib/password").then((m) => m.hashSandi("sandi-lama-123"))) } });
    await masukSebagai(u.id);
    await expect(gantiSandi(u.id, "salah", "sandi-baru-123")).rejects.toThrow("saat ini salah");
    await gantiSandi(u.id, "sandi-lama-123", "sandi-baru-123");
    expect(await sesiSekarang()).toBeNull();
  });

  it("Nonaktif, Resign, dan hapus menonaktifkan akun", async () => {
    await masukSebagai((await akunDari(b)).id);
    expect(await sesiSekarang()).not.toBeNull();

    await ubahStatus(b, "NONAKTIF", admin);
    expect(await sesiSekarang()).toBeNull();
    await ubahStatus(b, "AKTIF", admin);
    expect((await akunDari(b)).aktif).toBe(true);
    await ubahStatus(b, "RESIGN", admin);
    expect((await akunDari(b)).aktif).toBe(false);
    expect((await db.pegawai.findUniqueOrThrow({ where: { id: b } })).tanggalResign).not.toBeNull();

    await hapusPegawai(b, admin);
    expect((await db.pegawai.findUniqueOrThrow({ where: { id: b } })).dihapusPada).not.toBeNull();
    expect((await akunDari(b)).aktif).toBe(false);
    expect((await daftarPegawai(filterSchema.parse({}))).rows.map((r) => r.id)).toEqual([a]);
  });

  it("NIK ganda ditolak dengan menyebut pemiliknya, NIK tidak bisa diubah, perubahan tercatat", async () => {
    await expect(tambahPegawai(data(3, { nik: "NIK1" }), admin)).rejects.toThrow("NIK ini sudah dipakai oleh Pegawai 1");
    await expect(tambahPegawai(data(3, { email: "kp@uti.test" }), admin)).rejects.toThrow("Email ini sudah dipakai");
    await expect(ubahPegawai(a, data(1, { nik: "LAIN" }), admin)).rejects.toThrow("NIK tidak dapat diubah");

    await ubahPegawai(a, data(1, { email: "baru@uti.test", jabatan: "Ka. TU" }), admin);
    expect((await akunDari(a)).email).toBe("baru@uti.test");
    const log = await db.auditLog.findFirstOrThrow({ where: { aksi: "PEGAWAI_UBAH", entitasId: a } });
    expect(log).toMatchObject({ aktorId: admin, sebelum: { jabatan: "Staf TU, FTIK" }, sesudah: { jabatan: "Ka. TU" } });
    expect(JSON.stringify(await db.auditLog.findMany())).not.toContain("argon2");
  });
});

describe("pengenal login", () => {
  it("pegawai memakai NIK (email boleh kosong), Kepegawaian memakai email", async () => {
    expect(() => data(600, { email: "" })).toThrow(); // email wajib
    await tambahPegawai(data(600), admin);
    const akun = await cariAkun(" NIK600 ");
    expect(akun).toMatchObject({ email: "p600@uti.test", peran: "PEGAWAI" });
    expect((await cariAkun("KP@uti.test"))?.peran).toBe("KEPEGAWAIAN");
    await tambahPegawai(data(602, { email: "p602@uti.test" }), admin);
    expect(await cariAkun("p602@uti.test")).toBeNull(); // email pegawai bukan pengenal login
    expect(await cariAkun("")).toBeNull();
  });
});

describe("pesan login", () => {
  it("galat server tidak disamarkan sebagai kata sandi salah", async () => {
    const Galat = AuthError as unknown as new (type: string) => Error;
    const coba = async (type: string) => {
      vi.mocked(signIn).mockRejectedValueOnce(new Galat(type));
      return (await masukAction({}, new FormData())).pesan;
    };
    expect(await coba("CredentialsSignin")).toBe("NIK/email atau kata sandi salah.");
    expect(await coba("CallbackRouteError")).toContain("Server sedang bermasalah");
  });
});

describe("impor Excel", () => {
  async function berkas(baris: string[][]) {
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet("Pegawai");
    ws.addRow([...KOLOM_IMPOR]);
    ws.addRows(baris);
    return (await wb.xlsx.writeBuffer()) as ArrayBuffer;
  }
  const baris = (n: number, ubah: Partial<Record<(typeof KOLOM_IMPOR)[number], string>> = {}) => {
    const isi = {
      NIK: `IMP${n}`, NITK: "", Nama: `Impor ${n}`, Jabatan: "Staf", "Unit Kerja": "ftik",
      "Mulai Kerja": "10/10/2019", Email: `imp${n}@uti.test`, "No Telp": "", Keterangan: "Tetap", Status: "", ...ubah,
    };
    return KOLOM_IMPOR.map((k) => isi[k]);
  };

  it("55 baris valid tersimpan beserta akun; baris bermasalah dilaporkan dan dilewati", async () => {
    const isiBerkas = await berkas([
      ...Array.from({ length: 55 }, (_, i) => baris(i + 1)),
      baris(100, { NIK: "IMP1" }),
      baris(101, { "Unit Kerja": "Tidak Ada" }),
      baris(102, { Email: "bukan-email" }),
      baris(103, { NIK: "NIK1" }),
      baris(104, { "Mulai Kerja": "2021" }),
    ]);

    const pratinjau = await bacaImpor(isiBerkas);
    expect(pratinjau).toHaveLength(60);
    const salah = pratinjau.filter((b) => b.galat.length);
    expect(salah.map((b) => b.baris)).toEqual([57, 58, 59, 60, 61]);
    expect(salah[0].galat.join()).toContain("sama dengan baris 2");
    expect(await db.pegawai.count({ where: { nik: { startsWith: "IMP" } } })).toBe(0); // pratinjau tidak menulis

    const hasil = await simpanImpor(isiBerkas, admin);
    expect(hasil.akun).toHaveLength(55);
    expect(hasil.dilewati).toBe(5);
    expect(await db.pegawai.count({ where: { nik: { startsWith: "IMP" } } })).toBe(55);
    const u = await db.user.findUniqueOrThrow({ where: { email: "imp7@uti.test" } });
    expect(u).toMatchObject({ peran: "PEGAWAI", wajibGantiSandi: true, aktif: true });
    expect(await cocokSandi(u.passwordHash, hasil.akun.find((x) => x.nik === "IMP7")!.sandi)).toBe(true);
  });

  it("sel gabungan kosong, hyperlink, dan rumus tidak membuat galat server", async () => {
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet("Pegawai");
    ws.addRow([...KOLOM_IMPOR]);
    ws.mergeCells("I1:J1"); // judul tambahan kosong yang digabung
    const isi: ExcelJS.CellValue[] = baris(900);
    isi[2] = { richText: [{ text: "Nama " }, { text: "Berformat" }] };
    isi[6] = { text: "imp900@uti.test", hyperlink: "mailto:imp900@uti.test" };
    isi[3] = { formula: "A1", result: "Staf Rumus" };
    ws.addRow(isi);
    ws.addRow([]);
    ws.mergeCells("A3:H3"); // baris sekat kosong
    const hasil = await bacaImpor((await wb.xlsx.writeBuffer()) as ArrayBuffer);
    expect(hasil).toHaveLength(1);
    expect(hasil[0].galat).toEqual([]);
    expect(hasil[0].data).toMatchObject({ nama: "Nama Berformat", email: "imp900@uti.test", jabatan: "Staf Rumus" });
  });

  it("membaca bentuk spreadsheet lama: judul di baris 7, baris sekat, nama unit panjang", async () => {
    await db.unitKerja.create({ data: { nama: "Pelatihan Combased dan PKL", jenis: "BIRO_BAGIAN" } });
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet("DATA PEGAWAI");
    const judul = ["No.", "NITK", "NIK", "Nama", "Jabatan", "Unit Kerja", "Mulai Kerja", "Alamat Email"];
    ws.getRow(4).values = [undefined, "DATA PEGAWAI (CONTOH)"];
    ws.getRow(7).values = [undefined, ...judul];
    for (let i = 0; i < judul.length; i++) ws.mergeCells(7, i + 2, 8, i + 2);
    const sekat = (n: number, teks: string) => {
      ws.getRow(n).getCell(2).value = teks;
      ws.mergeCells(n, 2, n, 9);
    };
    sekat(9, "FTIK");
    ws.getRow(10).values = [undefined, 1, "-", "LAMA1", "Satu", "Ka. TU", "Fakultas Teknik dan Ilmu Komputer", new Date("2020-05-04"), "satu@uti.test"];
    sekat(11, "TU Pelatihan");
    ws.getRow(12).values = [undefined, 2, "", "LAMA2", "Dua", "Staf", "Pelatihan Combased & PKL\\", "1/9/2019", "dua@uti.test"];
    ws.getRow(13).values = [undefined, 3, "", "", "Tanpa NIK", "Staf", "FTIK", "01/09/2019", "tiga@uti.test"];

    const hasil = await bacaImpor((await wb.xlsx.writeBuffer()) as ArrayBuffer);
    expect(hasil.map((b) => [b.baris, b.isi.Nama, b.galat])).toEqual([
      [10, "Satu", []],
      [12, "Dua", []],
      [13, "Tanpa NIK", ["NIK wajib diisi."]],
    ]);
    expect(hasil[0].data).toMatchObject({ nik: "LAMA1", nitk: null, email: "satu@uti.test" });
  });

  it("menolak berkas yang bukan Excel", async () => {
    await expect(bacaImpor(new TextEncoder().encode("halo").buffer as ArrayBuffer)).rejects.toThrow("bukan Excel");
  });
});

describe("periode", () => {
  // Tanggal mengikuti tahun dan semester agar tidak tumpang tindih.
  const p = (tahunAkademik: string, semester: string) => {
    const [awal, akhir] = tahunAkademik.split("/");
    const [mulai, selesai] = semester === "GANJIL" ? [`01/09/${awal}`, `28/02/${akhir}`] : [`01/03/${akhir}`, `31/08/${akhir}`];
    return periodeSchema.parse({ tahunAkademik, semester, mulai, selesai });
  };

  it("hanya satu yang aktif dan periode tertutup terkunci", async () => {
    const x = await buatPeriode(p("2026/2027", "GANJIL"), admin);
    const y = await buatPeriode(p("2026/2027", "GENAP"), admin);
    await aktifkanPeriode(x.id, admin);
    await aktifkanPeriode(y.id, admin);
    expect((await db.periode.findMany({ where: { aktif: true } })).map((r) => r.id)).toEqual([y.id]);
    await expect(db.periode.update({ where: { id: x.id }, data: { aktif: true } })).rejects.toThrow();

    await db.periode.update({ where: { id: x.id }, data: { ditutup: true } });
    await expect(aktifkanPeriode(x.id, admin)).rejects.toThrow("sudah ditutup");
    await expect(ubahPeriode(x.id, p("2028/2029", "GANJIL"), admin)).rejects.toThrow("sudah ditutup");
    await expect(buatPeriode(p("2026/2027", "GENAP"), admin)).rejects.toThrow("sudah ada");
  });

  it("menolak tahun akademik yang tidak berurutan", () => {
    expect(() => p("2026/2028", "GANJIL")).toThrow();
  });
});

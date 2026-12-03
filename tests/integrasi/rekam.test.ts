// Siklus validasi dan hak akses bukti terhadap PostgreSQL sungguhan.
import { mkdtempSync } from "node:fs";
import { readdir } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { beforeAll, describe, expect, it, vi } from "vitest";

const sesi = vi.hoisted(() => ({ nilai: null as null | { uid: string; sidik: string } }));

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NOT_FOUND");
  },
  redirect: (url: string) => {
    throw new Error(`REDIRECT ${url}`);
  },
}));
vi.mock("@/lib/auth", () => ({ auth: async () => sesi.nilai, sidikSandi: (h: string) => h.slice(-16) }));

import { GET as unduh } from "@/app/api/berkas/[id]/route";
import { db } from "@/lib/db";
import { tandaiDibacaAction } from "@/modules/notifikasi/actions";
import { notifikasiSaya } from "@/modules/notifikasi/queries";
import { pegawaiSchema } from "@/modules/pegawai/schema";
import { tambahPegawai } from "@/modules/pegawai/service";
import { hapusRekamAction, putuskanAction, simpanRekamAction } from "@/modules/validasi/actions";
import { antreanValidasi, rekamMilik } from "@/modules/validasi/queries";

const folder = mkdtempSync(path.join(os.tmpdir(), "bukti-"));
process.env.UPLOAD_DIR = folder;

let admin: string;
const peg = { a: "", b: "" };

async function masuk(userId: string) {
  const u = await db.user.findUniqueOrThrow({ where: { id: userId } });
  sesi.nilai = { uid: u.id, sidik: u.passwordHash.slice(-16) };
}
const sebagaiAdmin = () => masuk(admin);
const sebagai = async (k: "a" | "b") => masuk((await db.user.findUniqueOrThrow({ where: { pegawaiId: peg[k] } })).id);

const pdf = (nama = "sertifikat.pdf") => new File(["%PDF-1.4 contoh"], nama, { type: "application/pdf" });

const PELATIHAN = {
  kategori: "EKSTERNAL",
  nama: "Workshop Karya Tulis",
  jenis: "Penulisan",
  lembaga: "LLDIKTI",
  level: "NASIONAL",
  tanggalMulai: "12/03/2026",
};

function form(nilai: Record<string, string>, aksi: string, berkas?: File, peserta: string[] = []) {
  const f = new FormData();
  for (const [k, v] of Object.entries(nilai)) f.set(k, v);
  f.set("aksi", aksi);
  if (berkas) f.set("berkas", berkas);
  for (const p of peserta) f.append("peserta", p);
  return f;
}

const pesan = (h: { ok: boolean; pesan?: string }) => (h.ok ? "OK" : h.pesan);
const idDari = (h: Awaited<ReturnType<typeof simpanRekamAction>>) => {
  if (!h.ok) throw new Error(h.pesan);
  return h.data.ids[0];
};
const item = (id: string) => db.pelatihan.findUniqueOrThrow({ where: { id } });
const berkasDiDisk = async () =>
  (await readdir(folder, { recursive: true, withFileTypes: true })).filter((e) => e.isFile()).length;
const minta = (id: string, lihat = false) =>
  unduh(new Request(`http://x/api/berkas/${id}${lihat ? "?lihat" : ""}`), { params: Promise.resolve({ id }) });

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
  const unit = (await db.unitKerja.create({ data: { nama: "FTIK", jenis: "FAKULTAS" } })).id;
  for (const k of ["a", "b"] as const) {
    const d = pegawaiSchema.parse({
      nik: `NIK-${k}`, nitk: "", nama: `Pegawai ${k.toUpperCase()}`, jabatan: "Staf", unitKerjaId: unit,
      mulaiKerja: "01/01/2020", email: `${k}@uti.test`, telepon: "", keterangan: "TETAP", status: "AKTIF",
    });
    peg[k] = (await tambahPegawai(d, admin)).id;
  }
  await db.user.updateMany({ data: { wajibGantiSandi: false } });
});

describe("siklus kirim, tolak, perbaiki, terima", () => {
  let id: string;
  const versi = async () => (await item(id)).updatedAt.toISOString();

  it("draf boleh tanpa bukti; kirim tanpa bukti ditolak", async () => {
    await sebagai("a");
    id = idDari(await simpanRekamAction("pelatihan", null, form(PELATIHAN, "simpan")));
    expect(await item(id)).toMatchObject({ status: "DRAF", pegawaiId: peg.a });
    expect(pesan(await simpanRekamAction("pelatihan", id, form(PELATIHAN, "kirim")))).toBe(
      "Bukti wajib dilampirkan sebelum dikirim untuk validasi.",
    );
    expect((await item(id)).status).toBe("DRAF");
  });

  it("kirim dengan bukti: Menunggu, Kepegawaian diberi tahu", async () => {
    await simpanRekamAction("pelatihan", id, form(PELATIHAN, "kirim", pdf()));
    expect((await item(id)).status).toBe("MENUNGGU");
    expect((await antreanValidasi()).map((b) => b.id)).toEqual([id]);
    expect((await notifikasiSaya(admin)).daftar[0].judul).toContain("Pengajuan baru");
  });

  it("menolak wajib bercatatan; item kembali ke pegawai", async () => {
    await sebagaiAdmin();
    expect(pesan(await putuskanAction("pelatihan", id, "tolak", "   ", await versi()))).toContain("wajib");
    expect(pesan(await putuskanAction("pelatihan", id, "tolak", "Sertifikat buram", await versi()))).toBe("OK");
    expect(await item(id)).toMatchObject({ status: "DITOLAK", catatanValidasi: "Sertifikat buram" });
    const u = await db.user.findUniqueOrThrow({ where: { pegawaiId: peg.a } });
    expect((await notifikasiSaya(u.id)).daftar[0].judul).toContain("ditolak: Sertifikat buram");
    // Pengajuan sudah diselesaikan: notifikasinya di Kepegawaian hilang.
    expect((await notifikasiSaya(admin)).daftar.filter((n) => n.judul.includes("Pengajuan baru"))).toHaveLength(0);
  });

  it("pegawai memperbaiki dan kirim ulang", async () => {
    await sebagai("a");
    await simpanRekamAction("pelatihan", id, form({ ...PELATIHAN, nama: "Workshop KTI" }, "simpan"));
    expect((await item(id)).status).toBe("DITOLAK");
    await simpanRekamAction("pelatihan", id, form({ ...PELATIHAN, nama: "Workshop KTI" }, "kirim", pdf("baru.pdf")));
    expect(await item(id)).toMatchObject({ status: "MENUNGGU", catatanValidasi: null });
    // Sudah diperbaiki dan dikirim ulang: notifikasi "ditolak" milik pegawai hilang, pengajuan baru muncul di Kepegawaian.
    const u = await db.user.findUniqueOrThrow({ where: { pegawaiId: peg.a } });
    expect((await notifikasiSaya(u.id)).daftar.filter((n) => n.judul.includes("ditolak"))).toHaveLength(0);
    expect((await notifikasiSaya(admin)).daftar.filter((n) => n.judul.includes("Pengajuan baru"))).toHaveLength(1);
    expect(await db.berkas.count()).toBe(1); // bukti lama dibuang
    expect(await berkasDiDisk()).toBe(1);
  });

  it("validasi atas isi yang sudah berubah ditolak, lalu Diterima", async () => {
    const lama = await versi();
    await sebagai("a");
    await simpanRekamAction("pelatihan", id, form(PELATIHAN, "simpan"));
    await sebagaiAdmin();
    expect(pesan(await putuskanAction("pelatihan", id, "terima", "", lama))).toContain("baru saja diubah");
    expect(pesan(await putuskanAction("pelatihan", id, "terima", "", await versi()))).toBe("OK");
    expect(await item(id)).toMatchObject({ status: "DITERIMA", divalidasiOlehId: admin });
    expect(pesan(await putuskanAction("pelatihan", id, "tolak", "telat", await versi()))).toContain("tidak sedang menunggu");
  });

  it("item Diterima terkunci untuk pegawai, tetapi bisa diubah Kepegawaian", async () => {
    await sebagai("a");
    expect(pesan(await simpanRekamAction("pelatihan", id, form(PELATIHAN, "simpan")))).toContain("hanya dapat diubah Kepegawaian");
    expect(pesan(await hapusRekamAction("pelatihan", id))).toContain("hanya dapat diubah Kepegawaian");
    await sebagaiAdmin();
    await simpanRekamAction("pelatihan", id, form({ ...PELATIHAN, level: "REGIONAL" }, "simpan"));
    expect(await item(id)).toMatchObject({ status: "DITERIMA", level: "REGIONAL" });
    expect(await db.auditLog.count({ where: { entitasId: id, aksi: "REKAM_UBAH", aktorId: admin } })).toBe(1);
  });

  it("riwayat validasi dan audit lengkap", async () => {
    const riwayat = await db.riwayatValidasi.findMany({ where: { itemId: id }, orderBy: { createdAt: "asc" } });
    expect(riwayat.map((r) => r.status)).toEqual(["DRAF", "MENUNGGU", "DITOLAK", "MENUNGGU", "DITERIMA"]);
    expect(await db.auditLog.count({ where: { entitasId: id, aksi: { startsWith: "VALIDASI_" } } })).toBe(2);
  });
});

describe("hak akses", () => {
  let idA: string;
  let berkasA: string;

  beforeAll(async () => {
    await sebagai("a");
    idA = idDari(await simpanRekamAction("pelatihan", null, form(PELATIHAN, "kirim", pdf())));
    berkasA = (await item(idA)).berkasId!;
  });

  it("pegawai B tidak bisa melihat, mengubah, menghapus, atau memvalidasi item A", async () => {
    await sebagai("b");
    expect(await rekamMilik("pelatihan", peg.b)).toEqual([]);
    expect(pesan(await simpanRekamAction("pelatihan", idA, form(PELATIHAN, "simpan")))).toBe("Data tidak ditemukan.");
    expect(pesan(await hapusRekamAction("pelatihan", idA))).toBe("Data tidak ditemukan.");
    await expect(putuskanAction("pelatihan", idA, "terima", "", "x")).rejects.toThrow("NOT_FOUND");
    await expect(minta(berkasA)).rejects.toThrow("NOT_FOUND");
    expect((await item(idA)).status).toBe("MENUNGGU");
  });

  it("peserta dari form diabaikan untuk pegawai, dan pegawai tidak bisa menerima sendiri", async () => {
    await sebagai("b");
    const id = idDari(await simpanRekamAction("pelatihan", null, form(PELATIHAN, "kirim", pdf(), [peg.a])));
    expect((await item(id)).pegawaiId).toBe(peg.b);
    expect(pesan(await simpanRekamAction("pelatihan", null, form(PELATIHAN, "terima", pdf())))).toContain("Hanya Kepegawaian");
  });

  it("bukti bisa diunduh pemilik dan Kepegawaian; PDF boleh pratinjau", async () => {
    await sebagai("a");
    const res = await minta(berkasA);
    expect(res.status).toBe(200);
    expect(res.headers.get("content-disposition")).toContain("attachment");
    expect(await res.text()).toBe("%PDF-1.4 contoh");
    await sebagaiAdmin();
    expect((await minta(berkasA, true)).headers.get("content-disposition")).toContain("inline");
    sesi.nilai = null;
    await expect(minta(berkasA)).rejects.toThrow("REDIRECT /login");
  });

  it("notifikasi orang lain tidak bisa ditandai dibaca", async () => {
    const milikAdmin = (await notifikasiSaya(admin)).daftar.find((n) => !n.dibaca)!;
    await sebagai("b");
    await tandaiDibacaAction(milikAdmin.id);
    expect((await db.notifikasi.findUniqueOrThrow({ where: { id: milikAdmin.id } })).dibaca).toBe(false);
  });
});

describe("berkas, peserta banyak, dan pendidikan", () => {
  it("berkas berbahaya atau terlalu besar ditolak tanpa meninggalkan apa pun", async () => {
    await sebagai("a");
    const sebelum = [await db.pelatihan.count(), await berkasDiDisk()];
    const exe = new File(["MZ\u0090\u0000program"], "sertifikat.pdf", { type: "application/pdf" });
    expect(pesan(await simpanRekamAction("pelatihan", null, form(PELATIHAN, "kirim", exe)))).toBe(
      "Jenis berkas ini tidak dapat diunggah. Gunakan PDF, foto, atau dokumen.",
    );
    const besar = new File(["%PDF-", new Uint8Array(5 * 1024 * 1024)], "besar.pdf");
    expect(pesan(await simpanRekamAction("pelatihan", null, form(PELATIHAN, "kirim", besar)))).toContain("melebihi batas 5 MB");
    expect([await db.pelatihan.count(), await berkasDiDisk()]).toEqual(sebelum);
  });

  it("Kepegawaian menambah untuk banyak peserta: satu item dan satu berkas per orang", async () => {
    await sebagaiAdmin();
    expect(pesan(await simpanRekamAction("pelatihan", null, form(PELATIHAN, "terima", pdf())))).toContain("peserta");
    const h = await simpanRekamAction("pelatihan", null, form(PELATIHAN, "terima", pdf(), [peg.a, peg.b]));
    if (!h.ok) throw new Error(h.pesan);
    const items = await db.pelatihan.findMany({ where: { id: { in: h.data.ids } } });
    expect(items.map((i) => i.pegawaiId).sort()).toEqual([peg.a, peg.b].sort());
    expect(new Set(items.map((i) => i.berkasId)).size).toBe(2);
    expect(items.every((i) => i.status === "DITERIMA")).toBe(true);
  });

  it("menghapus draf ikut menghapus berkasnya", async () => {
    await sebagai("a");
    const sebelum = await berkasDiDisk();
    const id = idDari(await simpanRekamAction("pelatihan", null, form(PELATIHAN, "simpan", pdf())));
    expect(await berkasDiDisk()).toBe(sebelum + 1);
    expect(pesan(await hapusRekamAction("pelatihan", id))).toBe("OK");
    expect(await berkasDiDisk()).toBe(sebelum);
  });

  it("pendidikan, prestasi, organisasi: aturan bukti dan riwayat tidak tertimpa", async () => {
    await sebagai("a");
    const s1 = { jenjang: "S1", jurusan: "Informatika", institusi: "UTI", tahunLulus: "2018" };
    // Ijazah dan transkrip sama-sama wajib sebelum dikirim.
    expect(pesan(await simpanRekamAction("pendidikan", null, form(s1, "kirim")))).toContain("Ijazah wajib");
    expect(pesan(await simpanRekamAction("pendidikan", null, form(s1, "kirim", pdf("ijazah.pdf"))))).toContain("Transkrip wajib");
    const lengkap = (n: Record<string, string>) => {
      const f = form(n, "kirim", pdf("ijazah.pdf"));
      f.set("berkasTranskrip", pdf("transkrip.pdf"));
      return f;
    };
    idDari(await simpanRekamAction("pendidikan", null, lengkap(s1)));
    idDari(await simpanRekamAction("pendidikan", null, lengkap({ ...s1, jenjang: "S2", tahunLulus: "2022" })));
    const [baris1] = await rekamMilik("pendidikan", peg.a);
    expect(baris1.berkas?.namaAsli).toBe("ijazah.pdf");
    expect(baris1.berkasTranskrip?.namaAsli).toBe("transkrip.pdf");
    expect(await rekamMilik("pendidikan", peg.a)).toHaveLength(2);

    const p = { nama: "Lomba", level: "LOKAL", hasil: "JUARA", tahun: "2025" };
    expect(pesan(await simpanRekamAction("prestasi", null, form(p, "kirim")))).toContain("Bukti wajib");
    const o = { nama: "Panitia Wisuda", peran: "ANGGOTA", tahun: "2025" };
    idDari(await simpanRekamAction("organisasi", null, form(o, "kirim", pdf())));
    expect(pesan(await simpanRekamAction("organisasi", null, form({ ...o, tahun: "2999" }, "simpan")))).toContain("Periksa");
  });
});

it("jenjang: D-1, D-2, dan D-4 ditolak untuk pegawai dan Kepegawaian", async () => {
  const nilai = { jenjang: "D4", jurusan: "Akuntansi", institusi: "Kampus", tahunLulus: "2015" };
  await sebagai("a");
  for (const jenjang of ["D1", "D2", "D4"]) {
    expect(pesan(await simpanRekamAction("pendidikan", null, form({ ...nilai, jenjang }, "simpan")))).toContain("Periksa");
  }
  expect(pesan(await simpanRekamAction("pendidikan", null, form({ ...nilai, jenjang: "D3" }, "simpan")))).toBe("OK");
  await sebagaiAdmin();
  for (const jenjang of ["D1", "D2", "D4"]) {
    expect(pesan(await simpanRekamAction("pendidikan", null, form({ ...nilai, jenjang }, "simpan", undefined, [peg.a])))).toContain("Periksa");
  }
});

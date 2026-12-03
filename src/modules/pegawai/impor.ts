import ExcelJS from "exceljs";
import { catatAudit } from "@/lib/audit";
import { db } from "@/lib/db";
import { GalatBisnis } from "@/lib/hasil";
import { buatSandiAwal, hashSandi } from "@/lib/password";
import { formatTanggal } from "@/lib/tanggal";
import { pegawaiSchema, type PegawaiData } from "./schema";
import { simpanPegawaiBaru } from "./service";

export const MAKS_BYTE_IMPOR = 5 * 1024 * 1024;
export const MAKS_BARIS_IMPOR = 2000;

export const KOLOM_IMPOR = ["NIK", "NITK", "Nama", "Jabatan", "Unit Kerja", "Mulai Kerja", "Email", "No Telp", "Keterangan", "Status"] as const;
type Kolom = (typeof KOLOM_IMPOR)[number];
const WAJIB: Kolom[] = ["NIK", "Nama", "Jabatan", "Unit Kerja", "Mulai Kerja", "Email"];

// Judul kolom lain yang dipakai spreadsheet lama.
const ALIAS_KOLOM: Record<string, Kolom> = { "alamat email": "Email", "e-mail": "Email", "tmt": "Mulai Kerja" };
// Nama panjang di spreadsheet lama -> nama unit di sistem.
const ALIAS_UNIT: Record<string, string> = {
  "fakultas teknik dan ilmu komputer": "ftik",
  "fakultas ekonomi dan bisnis": "feb",
  "fakultas sastra dan ilmu pendidikan": "fsip",
};

/** "Pelatihan Combased & PKL" = "Pelatihan Combased dan PKL"; tanda baca dan spasi ganda diabaikan. */
export function samakanUnit(nama: string): string {
  const n = nama.toLowerCase().replaceAll("&", " dan ").replace(/[^a-z0-9]+/g, " ").trim();
  return ALIAS_UNIT[n] ?? n;
}

/** Mencari baris judul (boleh bukan baris pertama, boleh bukan lembar pertama). */
function cariJudul(wb: ExcelJS.Workbook) {
  for (const ws of wb.worksheets) {
    for (let n = 1; n <= Math.min(20, ws.rowCount); n++) {
      const posisi = new Map<Kolom, number>();
      ws.getRow(n).eachCell((c, i) => {
        const t = teksSel(c.value).toLowerCase();
        const kolom = KOLOM_IMPOR.find((k) => k.toLowerCase() === t) ?? ALIAS_KOLOM[t];
        if (kolom && !posisi.has(kolom)) posisi.set(kolom, i);
      });
      if (posisi.has("NIK") && posisi.has("Nama")) return { ws, baris: n, posisi };
    }
  }
  return null;
}

export type BarisImpor = {
  baris: number;
  isi: Record<Kolom, string>;
  galat: string[];
  data?: PegawaiData;
};

export async function buatTemplat(): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("Pegawai");
  ws.columns = KOLOM_IMPOR.map((header) => ({ header, width: header === "Nama" || header === "Email" ? 32 : 18 }));
  ws.getRow(1).font = { bold: true };
  ws.views = [{ state: "frozen", ySplit: 1 }];
  // Format teks supaya nol di depan NIK/NITK tidak hilang dan tanggal tidak diubah Excel.
  for (const kolom of [1, 2, 6, 8]) ws.getColumn(kolom).numFmt = "@";

  const ref = wb.addWorksheet("Petunjuk");
  ref.columns = [{ width: 40 }, { width: 40 }];
  ref.addRow(["Mulai Kerja berformat dd/mm/yyyy. Email wajib. Keterangan: Kontrak, Tetap, atau Magang (kosong = Tetap). Status boleh kosong (Aktif)."]);
  ref.addRow(["Unit Kerja harus salah satu nama berikut:"]);
  for (const u of await db.unitKerja.findMany({ orderBy: { nama: "asc" } })) ref.addRow([u.nama]);
  return Buffer.from(await wb.xlsx.writeBuffer());
}

// Tidak memakai cell.text: getter ExcelJS itu melempar TypeError pada sel gabungan yang kosong.
export function teksSel(v: ExcelJS.CellValue): string {
  if (v === null || v === undefined) return "";
  if (v instanceof Date) return formatTanggal(v);
  // Angka di atas 15 digit sudah dibulatkan Excel; biarkan gagal validasi daripada menyimpan NIK yang salah.
  if (typeof v === "number") return Number.isSafeInteger(v) ? String(v) : `${v} (format sel sebagai Teks)`;
  if (typeof v !== "object") return String(v).trim();
  if ("richText" in v) return v.richText.map((r) => r.text).join("").trim();
  if ("hyperlink" in v) return teksSel(v.text);
  if ("formula" in v || "sharedFormula" in v) return teksSel(v.result);
  return ""; // sel galat (#N/A, #REF!)
}

/** Membaca dan memvalidasi berkas. Dipanggil untuk pratinjau DAN saat menyimpan (data klien tidak dipercaya). */
export async function bacaImpor(berkas: ArrayBuffer): Promise<BarisImpor[]> {
  if (berkas.byteLength > MAKS_BYTE_IMPOR) throw new GalatBisnis("Ukuran berkas melebihi batas 5 MB.");
  const wb = new ExcelJS.Workbook();
  try {
    await wb.xlsx.load(berkas);
  } catch (e) {
    console.error("Impor: berkas gagal dibaca:", e);
    throw new GalatBisnis(
      "Berkas bukan Excel (.xlsx) yang dapat dibaca. Buka di Excel lalu Simpan Sebagai .xlsx, atau salin datanya ke templat yang disediakan.",
    );
  }
  const judul = cariJudul(wb);
  if (!judul) {
    throw new GalatBisnis(`Baris judul kolom tidak ditemukan. Perlu kolom: ${WAJIB.join(", ")}.`);
  }
  const { ws, posisi } = judul;
  const hilang = WAJIB.filter((k) => !posisi.has(k));
  if (hilang.length) throw new GalatBisnis(`Kolom tidak ditemukan: ${hilang.join(", ")}.`);
  if (ws.rowCount > 20_000) throw new GalatBisnis(`Maksimal ${MAKS_BARIS_IMPOR} baris per impor.`);

  const [unit, pegawai, pengguna] = await Promise.all([
    db.unitKerja.findMany(),
    db.pegawai.findMany({ select: { nik: true, nitk: true, email: true } }),
    db.user.findMany({ select: { email: true } }),
  ]);
  const unitDariNama = new Map(unit.map((u) => [samakanUnit(u.nama), u.id]));
  const terpakai = {
    nik: new Set(pegawai.map((p) => p.nik)),
    nitk: new Set(pegawai.flatMap((p) => (p.nitk ? [p.nitk] : []))),
    email: new Set([...pegawai, ...pengguna].flatMap((x) => (x.email ? [x.email] : []))),
  };
  const diBerkas = { nik: new Map<string, number>(), nitk: new Map<string, number>(), email: new Map<string, number>() };

  const hasil: BarisImpor[] = [];
  for (let n = judul.baris + 1; n <= ws.rowCount; n++) {
    const row = ws.getRow(n);
    const isi = Object.fromEntries(
      KOLOM_IMPOR.map((k) => {
        const i = posisi.get(k);
        const v = i ? teksSel(row.getCell(i).value) : "";
        return [k, v === "-" ? "" : v];
      }),
    ) as Record<Kolom, string>;
    const terisi = Object.values(isi).filter(Boolean);
    if (!terisi.length) continue;
    // Baris sekat (nama bagian digabung selebar tabel) dan judul dua baris bukan data pegawai.
    if (terisi.length >= 3 && new Set(terisi).size === 1) continue;
    if (isi.NIK.toLowerCase() === "nik" && isi.Nama.toLowerCase() === "nama") continue;
    if (hasil.length >= MAKS_BARIS_IMPOR) throw new GalatBisnis(`Maksimal ${MAKS_BARIS_IMPOR} baris per impor.`);

    const galat: string[] = [];
    const unitKerjaId = unitDariNama.get(samakanUnit(isi["Unit Kerja"]));
    if (!unitKerjaId) galat.push(isi["Unit Kerja"] ? `Unit Kerja "${isi["Unit Kerja"]}" belum terdaftar.` : "Unit kerja wajib diisi.");

    const cek = pegawaiSchema.omit({ unitKerjaId: true }).safeParse({
      nik: isi.NIK,
      nitk: isi.NITK,
      nama: isi.Nama,
      jabatan: isi.Jabatan,
      mulaiKerja: isi["Mulai Kerja"],
      email: isi.Email,
      telepon: isi["No Telp"],
      keterangan: (isi.Keterangan || "Tetap").toUpperCase().replace(/[^A-Z]/g, ""),
      status: isi.Status ? isi.Status.toUpperCase().replace(/[^A-Z]/g, "") : "AKTIF",
    });
    if (!cek.success) {
      // Satu pesan per kolom (yang pertama paling relevan).
      galat.push(...new Map(cek.error.issues.map((i) => [i.path[0], i.message] as const).reverse()).values());
    }

    const unik = { nik: isi.NIK, nitk: isi.NITK, email: isi.Email.toLowerCase() };
    for (const [kunci, label] of [["nik", "NIK"], ["nitk", "NITK"], ["email", "Email"]] as const) {
      const v = unik[kunci];
      if (!v) continue;
      if (terpakai[kunci].has(v)) galat.push(`${label} sudah terdaftar di sistem.`);
      const sebelumnya = diBerkas[kunci].get(v);
      if (sebelumnya) galat.push(`${label} sama dengan baris ${sebelumnya}.`);
      else diBerkas[kunci].set(v, n);
    }

    const data = galat.length === 0 && cek.success && unitKerjaId ? { ...cek.data, unitKerjaId } : undefined;
    hasil.push({ baris: n, isi, galat, data });
  }
  if (hasil.length === 0) throw new GalatBisnis("Tidak ada baris data di berkas.");
  return hasil;
}

/** Menyimpan seluruh baris valid dalam satu transaksi dan membuat akunnya. */
export async function simpanImpor(berkas: ArrayBuffer, aktorId: string) {
  const baris = await bacaImpor(berkas);
  const valid = baris.flatMap((b) => (b.data ? [b.data] : []));
  if (valid.length === 0) throw new GalatBisnis("Tidak ada baris valid untuk diimpor.");

  const akun: { data: PegawaiData; sandi: string; passwordHash: string }[] = [];
  for (const data of valid) {
    const sandi = buatSandiAwal();
    akun.push({ data, sandi, passwordHash: await hashSandi(sandi) });
  }

  await db.$transaction(
    async (tx) => {
      for (const a of akun) await simpanPegawaiBaru(tx, a.data, a.passwordHash, aktorId);
      await catatAudit(tx, {
        aktorId,
        aksi: "PEGAWAI_IMPOR",
        entitas: "pegawai",
        entitasId: "-",
        sesudah: { disimpan: akun.length, dilewati: baris.length - akun.length },
      });
    },
    { timeout: 120_000 },
  );

  return {
    akun: akun.map((a) => ({ nik: a.data.nik, nama: a.data.nama, sandi: a.sandi })),
    dilewati: baris.length - akun.length,
  };
}

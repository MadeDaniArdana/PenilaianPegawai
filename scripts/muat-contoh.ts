// Memuat spreadsheet lama "FTIK - TENAGA KEPENDIDIKAN" sebagai DATA UJI ke database pada DATABASE_URL.
//   npx tsx --conditions=react-server scripts/muat-contoh.ts "<berkas.xlsx>"
// Aman diulang: yang sudah ada dilewati. JANGAN dipakai di server produksi, karena isinya sebagian
// karangan: NIK "DUMMY-<baris>" untuk yang kosong, tanggal pelatihan, tahun lulus, dan berkas bukti.
// ponytail: terikat tata letak satu berkas ini; impor data lama yang sebenarnya adalah rilis 2.
import "dotenv/config";
import { readFileSync } from "node:fs";
import ExcelJS from "exceljs";
import { db } from "../src/lib/db";
import { simpanKinerja } from "../src/modules/kinerja/service";
import { bacaImpor, simpanImpor, teksSel } from "../src/modules/pegawai/impor";
import { buatPeriode } from "../src/modules/periode/service";
import { periodeSchema } from "../src/modules/periode/schema";
import { simpanRekam, type Aktor } from "../src/modules/validasi/service";

const berkas = process.argv[2];
if (!berkas) throw new Error('Pemakaian: scripts/muat-contoh.ts "<berkas.xlsx>"');

/** "2. Nama Orang, S.Kom." -> "namaorang" */
const kunciNama = (t: string) => t.toLowerCase().replace(/^\s*\d+\.\s*/, "").split(",")[0].replace(/[^a-z]/g, "");

function jarak(a: string, b: string) {
  let baris = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const baru = [i];
    for (let j = 1; j <= b.length; j++) {
      baru[j] = Math.min(baru[j - 1] + 1, baris[j] + 1, baris[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    baris = baru;
  }
  return baris[b.length];
}

/** "1. A\n   lanjutan\n2. B" -> ["A lanjutan", "B"]; "-" berarti kosong. */
const butir = (t: string) =>
  t
    .split(/\n(?=\s*\d+\s*\.)/)
    .map((x) => x.replace(/^\s*\d+\s*\.\s*/, "").replace(/\s+/g, " ").trim())
    .filter((x) => x && x !== "-");

const tahunDari = (t: string, cadangan: number) => Number(/\b(20\d\d)\b/.exec(t)?.[1] ?? cadangan);
const tanpaTahun = (t: string) => t.replace(/\s*[-(]?\s*tahun\s+20\d\d\)?/i, "").trim();

async function main() {
  const admin = await db.user.findFirstOrThrow({ where: { peran: "KEPEGAWAIAN", aktif: true } });
  const aktor: Aktor = { userId: admin.id, peran: "KEPEGAWAIAN", pegawaiId: null };

  const wb = new ExcelJS.Workbook();
  const isi = readFileSync(berkas);
  const keArray = (b: Uint8Array) => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer;
  await wb.xlsx.load(keArray(isi));
  const lembar = (nama: string) => {
    const ws = wb.getWorksheet(nama);
    if (!ws) throw new Error(`Lembar "${nama}" tidak ada.`);
    return ws;
  };
  const sel = (ws: ExcelJS.Worksheet, alamat: string) => teksSel(ws.getCell(alamat).value).trim();

  // 1. Pegawai: pakai importir aplikasi; NIK kosong diisi nomor dummy.
  const dataPegawai = lembar("DATA PEGAWAI");
  for (const r of await bacaImpor(keArray(isi))) {
    if (!r.isi.NIK) dataPegawai.getCell(`D${r.baris}`).value = `DUMMY-${r.baris}`;
  }
  const lengkap = keArray(new Uint8Array(await wb.xlsx.writeBuffer()));
  // simpanImpor menolak berkas tanpa baris baru, mis. saat skrip diulang. Kata sandinya tidak dicetak.
  const adaBaru = (await bacaImpor(lengkap)).some((r) => !r.galat.length);
  console.log("pegawai baru:", adaBaru ? (await simpanImpor(lengkap, admin.id)).akun.length : 0);

  const pegawai = await db.pegawai.findMany({ where: { dihapusPada: null }, select: { id: true, nama: true } });
  const cari = (nama: string) => {
    const k = kunciNama(nama);
    const urut = pegawai.map((p) => ({ p, d: jarak(k, kunciNama(p.nama)) })).sort((a, b) => a.d - b.d);
    // Ejaan antar lembar berbeda tipis; tolak bila jauh atau ada dua kandidat sama dekat.
    if (urut[0] && urut[0].d <= 3 && urut[0].d !== urut[1]?.d) return urut[0].p.id;
    // Nama pendek yang di lembar lain ditulis tanpa nama belakang (atau sebaliknya).
    const awalan = pegawai.filter((p) => k.length >= 7 && (kunciNama(p.nama).startsWith(k) || k.startsWith(kunciNama(p.nama))));
    return awalan.length === 1 ? awalan[0].id : null;
  };

  // 2. Rekam jejak, langsung Diterima agar masuk penilaian.
  const pdf = Buffer.from("%PDF-1.4\n% BUKTI CONTOH (DATA UJI)\n%%EOF\n");
  const bukti = () => new File([pdf], "bukti-contoh.pdf", { type: "application/pdf" });
  const jumlah: Record<string, number> = {};
  const rj = lembar("REKAM JEJAK PEGAWAI");
  const takDikenal: number[] = [];

  for (let n = 11; n <= rj.rowCount; n++) {
    const nama = sel(rj, `B${n}`);
    if (!nama) continue;
    const pegawaiId = cari(nama);
    if (!pegawaiId) {
      takDikenal.push(n);
      continue;
    }
    const kol = (k: string) => butir(sel(rj, `${k}${n}`));
    const rekam: Record<string, Record<string, string>[]> = { pendidikan: [], pelatihan: [], prestasi: [], organisasi: [] };

    const institusi = sel(rj, `E${n}`).split("\n").map((x) => x.trim()).filter(Boolean);
    kol("D").forEach((t, i) => {
      const m = /^(S-?[123]|D-?[1-4]|SMA|SMK)\s*(.*)$/i.exec(t);
      if (!m) return;
      const jenjang = m[1].toUpperCase().replace("-", "").replace("SMK", "SMA");
      const lulus = { SMA: 2008, D1: 2010, D2: 2011, D3: 2012, D4: 2013, S1: 2015, S2: 2019, S3: 2023 }[jenjang]!;
      rekam.pendidikan.push({
        jenjang,
        jurusan: m[2] || "Umum",
        institusi: institusi[i] ?? institusi.at(-1) ?? "-",
        tahunLulus: String(lulus),
      });
    });

    const pelatihan = (kategori: string, level: string, t: string, lembaga: string, jenis = tanpaTahun(t)) =>
      rekam.pelatihan.push({
        kategori,
        level,
        nama: tanpaTahun(t),
        jenis,
        lembaga,
        tanggalMulai: `01/03/${tahunDari(t, 2020)}`,
        tanggalSelesai: "",
      });
    const kampus = "Universitas Teknokrat Indonesia";
    // Kolom F dan G sama-sama level lokal: penilaian hanya mengenal level, tidak ada wajib/pilihan.
    for (const t of [...kol("F"), ...kol("G")]) pelatihan("INTERNAL", "LOKAL", t, kampus);
    for (const [k, level] of [["H", "REGIONAL"], ["I", "NASIONAL"], ["J", "INTERNASIONAL"]]) {
      for (const t of kol(k)) pelatihan("EKSTERNAL", level, t, "Penyelenggara eksternal");
    }
    for (const t of kol("K")) {
      const level = sel(rj, `N${n}`).toUpperCase();
      pelatihan(
        "SERTIFIKASI_KOMPETENSI",
        ["LOKAL", "REGIONAL", "INTERNASIONAL"].includes(level) ? level : "NASIONAL",
        t,
        sel(rj, `M${n}`) || "BNSP",
        sel(rj, `L${n}`) || "Sertifikasi",
      );
    }

    for (const [k, level] of [["O", "LOKAL"], ["P", "REGIONAL"], ["Q", "NASIONAL"], ["R", "INTERNASIONAL"]]) {
      for (const t of kol(k)) {
        // Blok tanda tangan di bawah tabel ikut berada di kolom ini; hanya baris bertahun yang prestasi.
        if (!/20\d\d/.test(t)) continue;
        rekam.prestasi.push({ nama: t, level, hasil: /juara|terbaik/i.test(t) ? "JUARA" : "PESERTA", tahun: String(tahunDari(t, 2020)) });
      }
    }

    for (const t of kol("S")) {
      const m = /^(ketua|wakil|sekretaris|bendahara|koordinator|anggota)\s+(.*)$/i.exec(t);
      if (!m) continue;
      rekam.organisasi.push({ nama: tanpaTahun(m[2]), peran: m[1].toUpperCase(), tahun: String(tahunDari(t, 2020)) });
    }

    for (const [slug, daftar] of Object.entries(rekam)) {
      const where = { where: { pegawaiId } };
      const ada = await {
        pendidikan: () => db.pendidikan.count(where),
        pelatihan: () => db.pelatihan.count(where),
        prestasi: () => db.prestasi.count(where),
        organisasi: () => db.organisasi.count(where),
      }[slug]!();
      if (ada) continue;
      for (const nilai of daftar) {
        await simpanRekam(aktor, {
          slug,
          id: null,
          nilai,
          aksi: "terima",
          berkas: slug === "pendidikan" ? null : bukti(),
          peserta: [pegawaiId],
        });
        jumlah[slug] = (jumlah[slug] ?? 0) + 1;
      }
    }
  }
  console.log("rekam jejak ditambahkan:", jumlah);
  if (takDikenal.length) console.log("REKAM JEJAK, nama tak ada di DATA PEGAWAI (baris):", takDikenal.join(","));

  // 3. Periode dan nilai kinerja (hanya baris yang ada angkanya).
  const nk = lembar("NILAI_KINERJA");
  // Bukan teksSel: pembaca itu dibuat untuk kolom identitas dan menolak angka desimal.
  const angka = (alamat: string) => {
    const v = nk.getCell(alamat).value;
    const n = v && typeof v === "object" && "result" in v ? v.result : v;
    return typeof n === "number" ? n : null;
  };
  let tahunAjar = "";
  let semester = "";
  let tersimpan = 0;
  const lewat: number[] = [];
  for (let n = 11; n <= nk.rowCount; n++) {
    tahunAjar = sel(nk, `A${n}`) || tahunAjar;
    semester = sel(nk, `B${n}`) || semester;
    const nama = sel(nk, `C${n}`);
    const progja = angka(`E${n}`);
    const kuesioner = angka(`F${n}`);
    const m = /^(\d{4})-(\d{4})$/.exec(tahunAjar);
    const sem = /^(ganjil|genap)$/i.exec(semester)?.[1].toUpperCase();
    if (!m || !sem || !nama || progja === null || kuesioner === null) continue;
    const pegawaiId = cari(nama);
    if (!pegawaiId) {
      lewat.push(n);
      continue;
    }
    const tahunAkademik = `${m[1]}/${m[2]}`;
    const [awal, akhir] = sem === "GANJIL" ? [`01/09/${m[1]}`, `28/02/${m[2]}`] : [`01/03/${m[2]}`, `31/08/${m[2]}`];
    const data = periodeSchema.parse({ tahunAkademik, semester: sem, mulai: awal, selesai: akhir });
    const periode =
      (await db.periode.findFirst({ where: { tahunAkademik, semester: data.semester } })) ?? (await buatPeriode(data, admin.id));
    await simpanKinerja(periode.id, pegawaiId, { ketercapaianProgja: progja, kuesioner }, admin.id);
    tersimpan++;
  }
  console.log("nilai kinerja tersimpan:", tersimpan);
  if (lewat.length) console.log("NILAI_KINERJA, nama tak ada di DATA PEGAWAI (baris):", lewat.join(","));
}

main()
  .catch((e) => {
    console.error(e instanceof Error ? e.message : e);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());

import ExcelJS from "exceljs";
import type { Laporan } from "@/modules/laporan/service";
import { barisTtd, kop, logo, rasioLogo } from "./kop";
import { rentangSama } from "./susun";

const SIDEBAR = "FF14275E";
const garis: Partial<ExcelJS.Borders> = {
  top: { style: "thin" },
  left: { style: "thin" },
  bottom: { style: "thin" },
  right: { style: "thin" },
};
const isi = (argb: string): ExcelJS.Fill => ({ type: "pattern", pattern: "solid", fgColor: { argb } });
const ANGKA = /^[\d.,\-/]+$/;

/** Tabel kedua di bawah tabel utama: tiap kolomnya menggabung `span` kolom tabel utama. Mengembalikan baris terakhir. */
function tabelTambahan(ws: ExcelJS.Worksheet, t: NonNullable<Laporan["tambahan"]>[number], awal: number, n: number) {
  const gabungSel = (r: number, c: number, span: number, nilai: string, gaya: (sel: ExcelJS.Cell) => void) => {
    for (let k = 0; k < span; k++) ws.getCell(r, c + k).border = garis;
    if (span > 1) ws.mergeCells(r, c, r, c + span - 1);
    const sel = ws.getCell(r, c);
    sel.value = nilai;
    gaya(sel);
  };
  const judul = ws.getCell(awal, 1);
  judul.value = t.judul;
  judul.font = { bold: true };

  let r = awal + 1;
  let c = 1;
  for (const k of t.kolom) {
    gabungSel(r, c, k.span, k.label, (sel) => {
      sel.font = { bold: true, color: { argb: "FFFFFFFF" } };
      sel.fill = isi(SIDEBAR);
      sel.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
    });
    c += k.span;
  }
  ws.getRow(r).height = 32;

  const bagian = new Set(t.bagian);
  t.baris.forEach((b, i) => {
    r++;
    if (bagian.has(i)) {
      for (let k = 1; k <= n; k++) {
        const sel = ws.getCell(r, k);
        sel.fill = isi("FFC7D2FE");
        sel.border = { top: garis.top, bottom: garis.bottom };
      }
      ws.getCell(r, 1).value = b[0];
      ws.getCell(r, 1).font = { bold: true };
      return;
    }
    let kolom = 1;
    b.forEach((teks, j) => {
      gabungSel(r, kolom, t.kolom[j].span, teks, (sel) => {
        sel.alignment = { horizontal: j < 2 ? "left" : "center", vertical: "middle", wrapText: true };
      });
      kolom += t.kolom[j].span;
    });
  });
  return r;
}

/** Kop surat di pojok kiri atas, sejajar dengan tiga baris judul (baris 1-3). Tanpa public/logo-uti.png dilewati. */
function kopSurat(wb: ExcelJS.Workbook, ws: ExcelJS.Worksheet) {
  const gambar = logo();
  if (!gambar) return;
  const id = wb.addImage({ buffer: gambar as unknown as ExcelJS.Buffer, extension: "png" });
  ws.addImage(id, { tl: { col: 0.05, row: 0.2 }, ext: { width: Math.round(48 * rasioLogo(gambar)), height: 48 } });
}

/** Judul (baris 1-3) digabung dari kolom pertama di kanan kop surat sampai kolom `akhir`, agar tidak tertimpa gambar. */
function judulSejajarKop(ws: ExcelJS.Worksheet, akhir: number) {
  const gambar = logo();
  const px = (c: number) => (ws.getColumn(c).width ?? 10) * 7 + 5;
  const lebarLogo = gambar ? Math.round(48 * rasioLogo(gambar)) + 12 : 0;
  // Seperti PDF: judul di tengah seluruh lebar tabel selama tidak menabrak kop surat; bila sempit, mulai di kanan kop.
  const total = Array.from({ length: akhir }, (_, i) => px(i + 1)).reduce((x, y) => x + y, 0);
  const terpanjang = Math.max(...[1, 2, 3].map((r) => String(ws.getCell(r, 1).value ?? "").length)) * 7.5;
  let mulai = 1;
  if (total / 2 - terpanjang / 2 < lebarLogo) {
    for (let lebar = 0; mulai < akhir && lebar < lebarLogo; mulai++) lebar += px(mulai);
  }
  for (let r = 1; r <= 3; r++) {
    const sel = ws.getCell(r, 1);
    const { value, font } = sel;
    if (mulai > 1) {
      sel.value = null;
      ws.getCell(r, mulai).value = value;
      ws.getCell(r, mulai).font = font;
    }
    if (akhir > mulai) ws.mergeCells(r, mulai, r, akhir);
    ws.getCell(r, mulai).alignment = { horizontal: "center", vertical: "middle" };
  }
}

/** Blok tanda tangan seperti contoh layout: kiri rata kiri, kanan rata kanan, "Disetujui," di tengah baris kedua. */
function tandaTangan(ws: ExcelJS.Worksheet, penanda: Laporan["penanda"], awal: number, kanan: number) {
  barisTtd(penanda).forEach((b, i) => {
    const dasar = awal + i * 8; // salam, jabatan, 4 baris ruang tanda tangan, nama, 1 baris jeda
    const tulis = (baris: number, kolom: number, teks: string, rata: "left" | "right", tebal = false) => {
      const sel = ws.getCell(baris, kolom);
      sel.value = teks;
      sel.font = { bold: tebal };
      sel.alignment = { horizontal: rata };
    };
    if (b.tengah) {
      ws.mergeCells(dasar, 1, dasar, kanan);
      ws.getCell(dasar, 1).value = b.tengah;
      ws.getCell(dasar, 1).alignment = { horizontal: "center" };
    }
    for (const [p, kolom, rata] of [[b.kiri, 1, "left"], [b.kanan, kanan, "right"]] as const) {
      if (!p) continue;
      if (p.salam) tulis(dasar, kolom, p.salam, rata);
      tulis(dasar + 1, kolom, `${p.jabatan},`, rata);
      tulis(dasar + 6, kolom, p.nama ?? "(..............................)", rata, true);
    }
  });
}

/** Susunan seperti lembar "NILAI KOMPETENSI": variabel ke bawah, pegawai ke samping (Jumlah | Nilai). */
async function excelMatriks(l: Laporan, m: NonNullable<Laporan["matriks"]>): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("Nilai Kompetensi", {
    views: [{ state: "frozen", xSplit: 3, ySplit: 8 }],
    pageSetup: {
      paperSize: 8 as ExcelJS.PaperSize, // A3
      orientation: "landscape",
      fitToPage: true,
      fitToWidth: 0,
      fitToHeight: 1,
      margins: { left: 0.3, right: 0.3, top: 0.4, bottom: 0.4, header: 0.2, footer: 0.2 },
      printTitlesColumn: "A:C",
    },
  });
  const akhirKolom = Math.max(5, 3 + m.orang.length * 2);
  const k = kop();
  // Judul digabung selebar halaman pertama saja agar tetap terlihat saat pegawainya banyak.
  const lebarJudul = Math.min(akhirKolom, 23);
  [l.judul.toUpperCase(), k.universitas, `${l.filter} (dicetak ${l.tanggalCetak})`].forEach((teks, i) => {
    const sel = ws.getCell(i + 1, 1);
    sel.value = teks;
    sel.font = { bold: i < 2, size: i === 2 ? 11 : 13 };
    sel.alignment = { horizontal: "center" };
  });


  const tulis = (
    r: number,
    c: number,
    nilai: string | number | null,
    gaya: { warna?: string; tebal?: boolean; kiri?: boolean; angka?: boolean } = {},
  ) => {
    const sel = ws.getCell(r, c);
    sel.value = nilai;
    sel.border = garis;
    sel.font = { bold: gaya.tebal, color: { argb: gaya.warna === SIDEBAR ? "FFFFFFFF" : "FF000000" } };
    sel.alignment = { vertical: "middle", horizontal: gaya.kiri ? "left" : "center", wrapText: true };
    if (gaya.warna) sel.fill = isi(gaya.warna);
    if (gaya.angka) sel.numFmt = "0.##";
  };
  const gabung = (r1: number, c1: number, r2: number, c2: number, ...isiSel: Parameters<typeof tulis> extends [number, number, ...infer S] ? S : never) => {
    for (let r = r1; r <= r2; r++) for (let c = c1; c <= c2; c++) tulis(r, c, null, isiSel[1]);
    ws.mergeCells(r1, c1, r2, c2);
    tulis(r1, c1, ...isiSel);
  };
  // Tema biru yang sama dengan tabel lain; SIDEBAR = judul bertulisan putih.
  const MUDA = "FFE0E7FF";
  const PUCAT = "FFEEF2F9";
  const SEDANG = "FFC7D2FE";

  // Judul kolom: baris 4-8.
  gabung(4, 1, 8, 2, "VARIABEL KOMPETENSI", { warna: SIDEBAR, tebal: true });
  gabung(4, 3, 8, 3, "Bobot Nilai", { warna: SIDEBAR, tebal: true });
  if (m.orang.length) gabung(4, 4, 4, akhirKolom, "NAMA TENAGA KEPENDIDIKAN", { warna: SIDEBAR, tebal: true });
  m.orang.forEach((o, i) => {
    const c = 4 + i * 2;
    gabung(6, c, 6, c + 1, o.nama, { warna: MUDA, tebal: true });
    gabung(7, c, 7, c + 1, o.jabatan);
    tulis(8, c, "Jumlah");
    tulis(8, c + 1, "Nilai", { warna: PUCAT });
  });
  for (const [a, z] of rentangSama(m.orang.map((o) => o.unit))) {
    gabung(5, 4 + a * 2, 5, 5 + z * 2, `Unit Kerja: ${m.orang[a].unit}`, { warna: SEDANG, tebal: true });
  }
  ws.getRow(5).height = 28;
  ws.getRow(6).height = 32;
  ws.getRow(7).height = 32;

  let r = 9;
  for (const g of m.kelompok) {
    gabung(r, 1, r + g.baris.length - 1, 1, g.nama, { tebal: true, kiri: true });
    for (const b of g.baris) {
      tulis(r, 2, b.label, { warna: MUDA });
      tulis(r, 3, b.skor, { warna: PUCAT });
      b.isi.forEach((x, i) => {
        tulis(r, 4 + i * 2, x.jumlah || null);
        tulis(r, 5 + i * 2, x.nilai, { angka: true });
      });
      r++;
    }
    gabung(r, 1, r, 3, "JUMLAH", { tebal: true });
    g.jumlah.forEach((x, i) => {
      tulis(r, 4 + i * 2, x.jumlah, { warna: MUDA, tebal: true });
      tulis(r, 5 + i * 2, x.nilai, { warna: PUCAT, tebal: true, angka: true });
    });
    r++;
    gabung(r, 1, r, 3, `TOTAL NILAI (${g.persen}%)`, { tebal: true });
    g.total.forEach((n, i) => gabung(r, 4 + i * 2, r, 5 + i * 2, Math.round(n * 100) / 100, { warna: SEDANG, tebal: true, angka: true }));
    r += 2; // satu baris kosong antar variabel
  }
  if (m.orang.length) {
    gabung(r, 1, r, 3, "NILAI TENAGA KEPENDIDIKAN", { warna: SIDEBAR, tebal: true });
    m.akhir.forEach((n, i) => gabung(r, 4 + i * 2, r, 5 + i * 2, Math.round(n * 100) / 100, { warna: SIDEBAR, tebal: true, angka: true }));
    r++;
    gabung(r, 1, r, 3, `NILAI (${m.persenAkhir}%)`, { warna: SEDANG, tebal: true });
    m.akhirPersen.forEach((n, i) => gabung(r, 4 + i * 2, r, 5 + i * 2, Math.round(n * 100) / 100, { warna: SEDANG, tebal: true, angka: true }));
  } else {
    tulis(r, 1, "Tidak ada data untuk filter ini.", { kiri: true });
  }

  [18, 24, 8].forEach((lebar, i) => (ws.getColumn(i + 1).width = lebar));
  for (let c = 4; c <= akhirKolom; c++) ws.getColumn(c).width = 10;

  judulSejajarKop(ws, lebarJudul);
  kopSurat(wb, ws);
  tandaTangan(ws, l.penanda, r + 3, Math.max(4, lebarJudul));
  return Buffer.from(await wb.xlsx.writeBuffer());
}

/** Nama lembar: maks. 31 karakter, tanpa \ / * ? : [ ], dan unik di buku kerja. */
const namaLembar = (wb: ExcelJS.Workbook, teks: string) => {
  const dasar = teks.replace(/[\\/*?:[\]]/g, "-").slice(0, 28);
  let nama = dasar;
  for (let i = 2; wb.getWorksheet(nama); i++) nama = `${dasar} ${i}`;
  return nama;
};

/**
 * Satu lembar per bagian dokumen: tiap semester (dan gabungan Ganjil/Genap) di lembarnya sendiri, tetap satu berkas.
 * Tanda tangan hanya di lembar terakhir.
 */
export async function buatExcel(l: Laporan): Promise<Buffer> {
  if (l.matriks) return excelMatriks(l, l.matriks);
  const wb = new ExcelJS.Workbook();
  if (l.seksi) {
    const bagian = l.seksi;
    bagian.forEach((sk, i) =>
      tulisLembar(wb, { ...l, kolom: sk.kolom, baris: sk.baris, filter: sk.subjudul, tanggalCetak: "", seksi: undefined }, namaLembar(wb, sk.subjudul), i === bagian.length - 1, true),
    );
  } else tulisLembar(wb, l, "Laporan", true);
  return Buffer.from(await wb.xlsx.writeBuffer());
}

/** Tiga baris teratas: universitas, judul, filter. Header mulai baris 4 (dua baris bila ada kelompok kolom). */
function tulisLembar(wb: ExcelJS.Workbook, l: Laporan, nama: string, denganTtd: boolean, gabungUnit = false) {
  const dua = l.kolom.some((c) => c.grup);
  const barisHeader = dua ? 5 : 4;
  const ws = wb.addWorksheet(nama, {
    views: [{ state: "frozen", ySplit: barisHeader }],
    pageSetup: {
      paperSize: (l.kertas === "A3" ? 8 : 9) as ExcelJS.PaperSize, // A3 : A4
      orientation: "landscape",
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0,
      horizontalCentered: true,
      margins: { left: 0.4, right: 0.4, top: 0.5, bottom: 0.5, header: 0.2, footer: 0.2 },
      printTitlesRow: `4:${barisHeader}`,
    },
  });
  const n = l.kolom.length;
  const k = kop();
  // Kop seperti contoh layout: kop surat di pojok kiri atas, lalu judul, universitas, filter dan tanggal cetak.
  [l.judul.toUpperCase(), k.universitas, l.tanggalCetak ? `${l.filter} (dicetak ${l.tanggalCetak})` : l.filter].forEach((teks, i) => {
    const row = ws.addRow([teks]);
    row.font = { bold: i < 2, size: i === 0 ? 13 : 11 };
    row.height = i === 0 ? 22 : 17;
    row.getCell(1).alignment = { horizontal: "center", vertical: "middle" };
  });

  // Header
  ws.addRow(l.kolom.map((c) => c.grup ?? c.label));
  if (dua) {
    ws.addRow(l.kolom.map((c) => c.label));
    l.kolom.forEach((c, i) => {
      if (!c.grup) ws.mergeCells(4, i + 1, 5, i + 1);
    });
    for (const [awal, akhir] of rentangSama(l.kolom.map((c, i) => c.grup ?? `-${i}`))) {
      if (akhir > awal) ws.mergeCells(4, awal + 1, 4, akhir + 1);
    }
  }
  for (let r = 4; r <= barisHeader; r++) {
    for (let c = 1; c <= n; c++) {
      const sel = ws.getCell(r, c);
      sel.font = { bold: true, color: { argb: "FFFFFFFF" } };
      sel.fill = isi(SIDEBAR);
      sel.border = garis;
      sel.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
    }
  }

  // Isi. Nilai string disimpan sebagai teks, tidak dievaluasi sebagai rumus.
  const ringkasan = new Set(l.ringkasan);
  const bagian = new Set(l.bagian);
  const awalIsi = barisHeader + 1;
  l.baris.forEach((b, i) => {
    // Judul unit kerja: tidak digabung (filter tetap jalan); teksnya meluber ke sel kosong di kanannya.
    if (bagian.has(i)) {
      const row = ws.addRow([b[0]]);
      for (let c = 1; c <= n; c++) {
        const sel = row.getCell(c);
        sel.font = { bold: true };
        sel.fill = isi("FFC7D2FE");
        sel.border = { top: garis.top, bottom: garis.bottom };
      }
      return;
    }
    const row = ws.addRow(b);
    for (let c = 1; c <= n; c++) {
      const sel = row.getCell(c);
      sel.border = garis;
      sel.alignment = {
        vertical: "middle",
        wrapText: true,
        horizontal: c <= (l.gabung ?? 0) || ANGKA.test(b[c - 1]) ? "center" : "left",
      };
      if (ringkasan.has(i)) {
        sel.font = { bold: true };
        sel.fill = isi("FFE0E7FF");
      }
    }
  });

  // Sel bernilai sama digabung; baris rata-rata memakai satu label selebar kolom sebelum dua kolom terakhir.
  for (let kol = 0; kol < (l.gabung ?? 0); kol++) {
    const kunci = l.baris.map((b, i) =>
      bagian.has(i) || (kol > 0 && ringkasan.has(i)) ? `sendiri-${i}` : b.slice(0, kol + 1).join("\u0000"),
    );
    for (const [awal, akhir] of rentangSama(kunci)) {
      if (akhir > awal) ws.mergeCells(awalIsi + awal, kol + 1, awalIsi + akhir, kol + 1);
    }
  }
  for (const i of ringkasan) ws.mergeCells(awalIsi + i, 2, awalIsi + i, n - 2);
  // Unit Kerja yang sama berurutan digabung jadi satu sel.
  const kolUnit = gabungUnit ? l.kolom.findIndex((c) => c.label === "Unit Kerja") : -1;
  if (kolUnit >= 0) {
    // Jabatan digabung per unit: Jabatan yang sama di unit lain tidak ikut tergabung.
    const kolJabatan = l.kolom.findIndex((c) => c.label === "Jabatan");
    for (const [kol, kunci] of [[kolUnit, (b: string[]) => b[kolUnit]], ...(kolJabatan >= 0 ? [[kolJabatan, (b: string[]) => `${b[kolUnit]} ${b[kolJabatan]}`] as const] : [])] as const) {
      for (const [awal, akhir] of rentangSama(l.baris.map(kunci))) {
        if (akhir > awal) ws.mergeCells(awalIsi + awal, kol + 1, awalIsi + akhir, kol + 1);
      }
    }
  }

  if (!l.gabung) {
    ws.autoFilter = { from: { row: barisHeader, column: 1 }, to: { row: barisHeader + l.baris.length, column: n } };
  }
  l.kolom.forEach((c, i) => {
    const terpanjang = Math.max(c.label.length, ...l.baris.filter((_, j) => !ringkasan.has(j) && !bagian.has(j)).flatMap((b) => b[i].split("\n").map((t) => t.length)));
    ws.getColumn(i + 1).width = Math.min(45, Math.max(8, terpanjang + 3));
  });

  let akhirKonten = barisHeader + l.baris.length;
  for (const t of l.tambahan ?? []) akhirKonten = tabelTambahan(ws, t, akhirKonten + 2, n);
  judulSejajarKop(ws, n);
  kopSurat(wb, ws); // setelah semua baris ada: addImage tidak boleh mendahului baris judul
  if (denganTtd) tandaTangan(ws, l.penanda, akhirKonten + 3, Math.max(2, n));
}

import ExcelJS from "exceljs";
import type { Laporan } from "@/modules/laporan/service";
import { kop, logo } from "./kop";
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

/** Blok tanda tangan: "Mengetahui" di kolom 1, "Dibuat Oleh" di kolom `kanan`. */
function tandaTangan(wb: ExcelJS.Workbook, ws: ExcelJS.Worksheet, penanda: Laporan["penanda"], awal: number, kanan: number) {
  penanda.forEach((p, i) => {
    const kolom = i === 0 ? 1 : kanan;
    const tulis = (geser: number, teks: string, tebal = false) => {
      const sel = ws.getCell(awal + geser, kolom);
      sel.value = teks;
      sel.font = { bold: tebal };
    };
    tulis(0, p.salam);
    tulis(1, `${p.jabatan},`);
    tulis(6, p.nama ?? "(..............................)", true);
    if (p.gambar) {
      const id = wb.addImage({
        buffer: p.gambar.isi as unknown as ExcelJS.Buffer,
        extension: p.gambar.ext === "jpg" ? "jpeg" : "png",
      });
      ws.addImage(id, { tl: { col: kolom - 1 + 0.1, row: awal + 1.1 }, ext: { width: 120, height: 70 } });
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
  [l.judul.toUpperCase(), `${k.universitas} - ${k.unit}`, `${l.filter} (dicetak ${l.tanggalCetak})`].forEach((teks, i) => {
    const sel = ws.getCell(i + 1, 1);
    sel.value = teks;
    sel.font = { bold: i < 2, size: i === 2 ? 11 : 13 };
    sel.alignment = { horizontal: "center" };
    ws.mergeCells(i + 1, 1, i + 1, lebarJudul);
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

  tandaTangan(wb, ws, l.penanda, r + 3, Math.max(4, Math.min(akhirKolom, 23) - 3));
  return Buffer.from(await wb.xlsx.writeBuffer());
}

/** Tiga baris teratas: universitas, judul, filter. Header mulai baris 4 (dua baris bila ada kelompok kolom). */
export async function buatExcel(l: Laporan): Promise<Buffer> {
  if (l.matriks) return excelMatriks(l, l.matriks);
  const wb = new ExcelJS.Workbook();
  const dua = l.kolom.some((c) => c.grup);
  const barisHeader = dua ? 5 : 4;
  const ws = wb.addWorksheet("Laporan", {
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
  [`${k.universitas} - ${k.unit}`, `${l.judul} (dicetak ${l.tanggalCetak})`, `Filter: ${l.filter}`].forEach((teks, i) => {
    const row = ws.addRow([teks]);
    row.font = { bold: i < 2, size: i === 0 ? 14 : 11 };
    row.height = i === 0 ? 22 : 17;
    ws.mergeCells(i + 1, 1, i + 1, n);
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

  if (!l.gabung) {
    ws.autoFilter = { from: { row: barisHeader, column: 1 }, to: { row: barisHeader + l.baris.length, column: n } };
  }
  l.kolom.forEach((c, i) => {
    const terpanjang = Math.max(c.label.length, ...l.baris.filter((_, j) => !ringkasan.has(j) && !bagian.has(j)).flatMap((b) => b[i].split("\n").map((t) => t.length)));
    ws.getColumn(i + 1).width = Math.min(45, Math.max(8, terpanjang + 3));
  });

  const gambarLogo = logo();
  if (gambarLogo) {
    const id = wb.addImage({ buffer: gambarLogo as unknown as ExcelJS.Buffer, extension: "png" });
    ws.addImage(id, { tl: { col: 0.1, row: 0.1 }, ext: { width: 54, height: 54 } });
  }

  const awalTtd = barisHeader + l.baris.length + 3;
  let kananMulai = n;
  for (let lebar = 0; kananMulai > 1 && lebar < 28; kananMulai--) lebar += ws.getColumn(kananMulai).width ?? 10;
  tandaTangan(wb, ws, l.penanda, awalTtd, Math.max(2, kananMulai + 1));

  return Buffer.from(await wb.xlsx.writeBuffer());
}

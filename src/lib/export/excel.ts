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

/** Tiga baris teratas: universitas, judul, filter. Header mulai baris 4 (dua baris bila ada kelompok kolom). */
export async function buatExcel(l: Laporan): Promise<Buffer> {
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
  const awalIsi = barisHeader + 1;
  l.baris.forEach((b, i) => {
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
      kol > 0 && ringkasan.has(i) ? `ringkasan-${i}` : b.slice(0, kol + 1).join("\u0000"),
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
    const terpanjang = Math.max(c.label.length, ...l.baris.filter((_, j) => !ringkasan.has(j)).flatMap((b) => b[i].split("\n").map((t) => t.length)));
    ws.getColumn(i + 1).width = Math.min(45, Math.max(8, terpanjang + 3));
  });

  const gambarLogo = logo();
  if (gambarLogo) {
    const id = wb.addImage({ buffer: gambarLogo as unknown as ExcelJS.Buffer, extension: "png" });
    ws.addImage(id, { tl: { col: 0.1, row: 0.1 }, ext: { width: 54, height: 54 } });
  }

  // Blok tanda tangan: "Mengetahui" di kiri, "Dibuat Oleh" di kanan.
  const awalTtd = barisHeader + l.baris.length + 3;
  let kananMulai = n;
  for (let lebar = 0; kananMulai > 1 && lebar < 28; kananMulai--) lebar += ws.getColumn(kananMulai).width ?? 10;
  l.penanda.forEach((p, i) => {
    const kolom = i === 0 ? 1 : Math.max(2, kananMulai + 1);
    const tulis = (geser: number, teks: string, tebal = false) => {
      const sel = ws.getCell(awalTtd + geser, kolom);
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
      ws.addImage(id, { tl: { col: kolom - 1 + 0.1, row: awalTtd + 1.1 }, ext: { width: 120, height: 70 } });
    }
  });

  return Buffer.from(await wb.xlsx.writeBuffer());
}

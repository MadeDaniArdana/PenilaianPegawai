import ExcelJS from "exceljs";
import type { Laporan } from "@/modules/laporan/service";
import { kop } from "./kop";

/** Tiga baris teratas: universitas, judul, filter. Header di baris 4, dibekukan dan berfilter. */
export async function buatExcel(l: Laporan): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("Laporan", { views: [{ state: "frozen", ySplit: 4 }] });
  const k = kop();
  const atas = [
    `${k.universitas} - ${k.unit}`,
    `${l.judul} (dicetak ${l.tanggalCetak})`,
    `Filter: ${l.filter}`,
  ];
  atas.forEach((teks, i) => {
    ws.addRow([teks]).font = { bold: i < 2, size: i === 0 ? 14 : 11 };
    ws.mergeCells(i + 1, 1, i + 1, l.kolom.length);
  });
  ws.addRow(l.kolom.map((c) => c.label)).font = { bold: true };
  ws.addRows(l.baris); // nilai string disimpan sebagai teks, tidak dievaluasi sebagai rumus
  ws.autoFilter = { from: { row: 4, column: 1 }, to: { row: 4 + l.baris.length, column: l.kolom.length } };
  l.kolom.forEach((c, i) => {
    const terpanjang = Math.max(c.label.length, ...l.baris.map((b) => b[i].length));
    ws.getColumn(i + 1).width = Math.min(60, terpanjang + 2);
  });
  return Buffer.from(await wb.xlsx.writeBuffer());
}

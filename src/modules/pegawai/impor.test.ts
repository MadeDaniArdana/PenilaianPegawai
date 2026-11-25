// Tanpa database: pembacaan teks sel Excel.
import ExcelJS from "exceljs";
import { describe, expect, it } from "vitest";
import { teksSel } from "./impor";

describe("teksSel", () => {
  it("sel gabungan kosong tidak melempar galat (dulu merusak halaman impor)", async () => {
    const wb = new ExcelJS.Workbook();
    wb.addWorksheet("a").mergeCells("A1:B1");
    const baca = new ExcelJS.Workbook();
    await baca.xlsx.load(await wb.xlsx.writeBuffer());
    const row = baca.worksheets[0].getRow(1);
    expect([1, 2].map((i) => teksSel(row.getCell(i).value))).toEqual(["", ""]);
  });

  it("teks berformat, hyperlink, rumus, tanggal, angka, dan sel galat", () => {
    expect(teksSel({ richText: [{ text: " Nama " }, { text: "Berformat " }] })).toBe("Nama Berformat");
    expect(teksSel({ text: "a@uti.test", hyperlink: "mailto:a@uti.test" })).toBe("a@uti.test");
    expect(teksSel({ formula: "A1", result: "Staf" })).toBe("Staf");
    expect(teksSel({ formula: "A1" } as ExcelJS.CellValue)).toBe("");
    expect(teksSel(new Date("2020-02-01"))).toBe("01/02/2020");
    expect(teksSel(2128001)).toBe("2128001");
    expect(teksSel(12345678901234567890)).toContain("format sel sebagai Teks");
    expect(teksSel({ error: "#N/A" })).toBe("");
  });
});

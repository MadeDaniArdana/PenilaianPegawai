import ExcelJS from "exceljs";
import { describe, expect, it } from "vitest";
import { kenaliTipe } from "./tipe-berkas";

/** ZIP minimal tanpa kompresi (CRC dibiarkan nol; pengenal tipe tidak memeriksanya). */
function zip(...nama: string[]) {
  const lokal: Buffer[] = [];
  const pusat: Buffer[] = [];
  let posisi = 0;
  for (const n of nama) {
    const nb = Buffer.from(n);
    const l = Buffer.alloc(30);
    l.writeUInt32LE(0x04034b50, 0);
    l.writeUInt16LE(nb.length, 26);
    const p = Buffer.alloc(46);
    p.writeUInt32LE(0x02014b50, 0);
    p.writeUInt16LE(nb.length, 28);
    p.writeUInt32LE(posisi, 42);
    lokal.push(l, nb);
    pusat.push(p, nb);
    posisi += 30 + nb.length;
  }
  const dir = Buffer.concat(pusat);
  const akhir = Buffer.alloc(22);
  akhir.writeUInt32LE(0x06054b50, 0);
  akhir.writeUInt16LE(nama.length, 10);
  akhir.writeUInt32LE(dir.length, 12);
  akhir.writeUInt32LE(posisi, 16);
  return Buffer.concat([...lokal, dir, akhir]);
}

const ole = (...penanda: string[]) =>
  Buffer.concat([Buffer.from("d0cf11e0a1b11ae1", "hex"), ...penanda.map((s) => Buffer.from(s, "utf16le"))]);
const ext = (b: Buffer) => kenaliTipe(b)?.ext ?? null;

describe("kenaliTipe", () => {
  it("menerima PDF, foto, dan dokumen", async () => {
    expect(ext(Buffer.from("%PDF-1.7\n1 0 obj"))).toBe("pdf");
    expect(ext(Buffer.from("89504e470d0a1a0a0000", "hex"))).toBe("png");
    expect(ext(Buffer.from("ffd8ffe000104a46", "hex"))).toBe("jpg");
    const wb = new ExcelJS.Workbook();
    wb.addWorksheet("a").addRow(["x"]);
    expect(ext(Buffer.from(await wb.xlsx.writeBuffer()))).toBe("xlsx");
    expect(ext(zip("[Content_Types].xml", "word/document.xml"))).toBe("docx");
    expect(ext(ole("WordDocument"))).toBe("doc");
  });

  it("menolak berkas eksekusi dan skrip", () => {
    for (const isi of [
      "MZ\x90\x00program",
      "\x7fELF\x02\x01",
      "#!/bin/sh\nrm -rf /",
      "<html><script>alert(1)</script></html>",
      '<svg xmlns="http://www.w3.org/2000/svg" onload="x()"/>',
      "console.log(1)",
      "%PDF-1.7 /OpenAction << /S /JavaScript >>",
      "{\\rtf1 {\\object\\objdata 0105}}",
    ]) {
      expect(ext(Buffer.from(isi, "latin1")), isi).toBeNull();
    }
  });

  it("menolak wadah berisi makro, installer, atau ZIP biasa", () => {
    expect(ext(zip("[Content_Types].xml", "word/document.xml", "word/vbaProject.bin"))).toBeNull();
    expect(ext(zip("META-INF/MANIFEST.MF", "Main.class"))).toBeNull();
    expect(ext(zip("foto.jpg"))).toBeNull();
    expect(ext(ole("WordDocument", "_VBA_PROJECT"))).toBeNull();
    expect(ext(ole("SummaryInformation"))).toBeNull(); // mis. .msi
  });
});

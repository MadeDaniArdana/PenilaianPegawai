// Mengenali tipe dari ISI berkas. Daftar izin: yang tidak dikenali ditolak (termasuk exe, skrip, HTML, SVG, teks).
// ponytail: pemeriksaan makro/skrip berbasis pencarian penanda, bukan antivirus; tambahkan ClamAV bila diperlukan.
export type TipeBerkas = { mime: string; ext: string };

const t = (mime: string, ext: string): TipeBerkas => ({ mime, ext });
const OOXML = "application/vnd.openxmlformats-officedocument";

const diawali = (b: Buffer, hex: string, posisi = 0) =>
  b.subarray(posisi, posisi + hex.length / 2).equals(Buffer.from(hex, "hex"));
const teksDi = (b: Buffer, dari: number, sampai: number) => b.toString("latin1", dari, sampai);

/** Nama entri dari central directory ZIP; null bila strukturnya tidak utuh. */
function entriZip(b: Buffer): string[] | null {
  const akhir = b.lastIndexOf(Buffer.from("504b0506", "hex"));
  if (akhir < 0 || akhir + 22 > b.length) return null;
  const jumlah = b.readUInt16LE(akhir + 10);
  let p = b.readUInt32LE(akhir + 16);
  const nama: string[] = [];
  for (let i = 0; i < jumlah; i++) {
    if (p + 46 > b.length || b.readUInt32LE(p) !== 0x02014b50) return null;
    const n = b.readUInt16LE(p + 28);
    nama.push(b.toString("utf8", p + 46, p + 46 + n));
    p += 46 + n + b.readUInt16LE(p + 30) + b.readUInt16LE(p + 32);
  }
  return nama;
}

function dokumenZip(b: Buffer): TipeBerkas | null {
  const nama = entriZip(b);
  if (!nama) return null;
  const berbahaya = /(vbaProject\.bin$|^Basic\/|^Scripts\/|\.(exe|dll|com|scr|msi|bat|cmd|ps1|vbs|js|jar|sh)$)/i;
  if (nama.some((n) => berbahaya.test(n))) return null;

  if (nama.includes("[Content_Types].xml")) {
    if (nama.some((n) => n.startsWith("word/"))) return t(`${OOXML}.wordprocessingml.document`, "docx");
    if (nama.some((n) => n.startsWith("xl/"))) return t(`${OOXML}.spreadsheetml.sheet`, "xlsx");
    if (nama.some((n) => n.startsWith("ppt/"))) return t(`${OOXML}.presentationml.presentation`, "pptx");
    return null;
  }
  // OpenDocument: entri pertama "mimetype" tanpa kompresi.
  if (teksDi(b, 30, 38) === "mimetype") {
    const awal = 30 + b.readUInt16LE(26) + b.readUInt16LE(28);
    const m = /^application\/vnd\.oasis\.opendocument\.(text|spreadsheet|presentation)/.exec(teksDi(b, awal, awal + 60));
    if (m) return t(m[0], { text: "odt", spreadsheet: "ods", presentation: "odp" }[m[1] as "text"]);
  }
  return null;
}

/** Office lama (doc/xls/ppt). Format wadah yang sama dipakai installer .msi, jadi isinya diperiksa. */
function dokumenOle(b: Buffer): TipeBerkas | null {
  const ada = (s: string) => b.includes(Buffer.from(s, "utf16le"));
  if (ada("_VBA_PROJECT") || ada("Macros")) return null;
  if (ada("WordDocument")) return t("application/msword", "doc");
  if (ada("Workbook")) return t("application/vnd.ms-excel", "xls");
  if (ada("PowerPoint Document")) return t("application/vnd.ms-powerpoint", "ppt");
  return null;
}

export function kenaliTipe(b: Buffer): TipeBerkas | null {
  if (teksDi(b, 0, 5) === "%PDF-") {
    return b.includes("/JavaScript") || b.includes("/Launch") ? null : t("application/pdf", "pdf");
  }
  if (diawali(b, "ffd8ff")) return t("image/jpeg", "jpg");
  if (diawali(b, "89504e470d0a1a0a")) return t("image/png", "png");
  if (["GIF87a", "GIF89a"].includes(teksDi(b, 0, 6))) return t("image/gif", "gif");
  if (teksDi(b, 0, 4) === "RIFF" && teksDi(b, 8, 12) === "WEBP") return t("image/webp", "webp");
  if (teksDi(b, 0, 2) === "BM" && diawali(b, "00000000", 6)) return t("image/bmp", "bmp");
  if (diawali(b, "49492a00") || diawali(b, "4d4d002a")) return t("image/tiff", "tif");
  if (teksDi(b, 4, 8) === "ftyp" && /^(heic|heix|heif|mif1|msf1)$/.test(teksDi(b, 8, 12))) return t("image/heic", "heic");
  if (diawali(b, "504b0304")) return dokumenZip(b);
  if (diawali(b, "d0cf11e0a1b11ae1")) return dokumenOle(b);
  if (teksDi(b, 0, 5) === "{\\rtf") return b.includes("\\objdata") ? null : t("application/rtf", "rtf");
  return null;
}

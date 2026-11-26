// Siapa penanda tangan laporan: pegawai yang Jabatan (+ unit kerja)-nya cocok dengan judul jabatan di
// blok tanda tangan. Judulnya bisa diubah Kepegawaian; yang di sini hanya bawaan. Murni, tanpa I/O.
// ponytail: dua slot tetap (seperti spreadsheet lama); tambah baris di SLOT bila perlu penanda ketiga.
export const SLOT = [
  { kunci: "kepegawaian", salam: "Mengetahui,", jabatan: "Ka. Kepegawaian" },
  { kunci: "baak", salam: "Dibuat Oleh,", jabatan: "Ka. BAAK FTIK" },
] as const;

export type Calon = { id: string; nama: string; jabatan: string; unit: string };

/** "Kepala"/"Ka." disamakan, begitu pula "Tata Usaha"/"TU" dengan "BAAK" (jabatan yang sama di UTI). */
const kata = (teks: string) =>
  teks
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .replace(/\bkepala\b/g, "ka")
    .replace(/\b(tata ?usaha|tu)\b/g, "baak")
    .trim()
    .split(" ");

/** Cocok bila kata pertamanya sama ("Wakil Ka. ..." bukan "Ka. ...") dan semua kata judul ada. */
function cocok(judul: string, p: Calon) {
  const [pertama, ...sisa] = kata(judul);
  const milik = kata(`${p.jabatan} ${p.unit}`);
  return !!pertama && milik[0] === pertama && sisa.every((k) => milik.includes(k));
}

/** `pejabat` hanya terisi bila tepat satu orang cocok; selain itu nama dikosongkan, tidak ditebak. */
export function cariPejabat(pegawai: Calon[], judul: Record<string, string> = {}) {
  return SLOT.map((slot) => {
    const jabatan: string = judul[slot.kunci] ?? slot.jabatan;
    const calon = pegawai.filter((p) => cocok(jabatan, p));
    return { ...slot, jabatan, calon, pejabat: calon.length === 1 ? calon[0] : null };
  });
}

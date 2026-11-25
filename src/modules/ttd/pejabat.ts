// Siapa penanda tangan laporan, ditentukan dari Jabatan di Data Pegawai. Murni, tanpa I/O.
// Susunannya mengikuti blok tanda tangan pada spreadsheet lama.
// ponytail: dua slot tetap; jadikan tabel konfigurasi bila unit lain punya blok tanda tangan sendiri.
export const SLOT = [
  { kunci: "kepegawaian", salam: "Mengetahui,", jabatan: "Ka. Kepegawaian", memuat: "kepegawaian", utamakan: null },
  { kunci: "baak", salam: "Dibuat Oleh,", jabatan: "Ka. BAAK FTIK", memuat: "baak", utamakan: "ftik" },
] as const;

export type Calon = { id: string; nama: string; jabatan: string; unit: string };

const kata = (t: string) => t.toLowerCase().split(/[^\p{L}\p{N}]+/u);
const kepala = (jabatan: string) => /^\s*(kepala\b|ka\.|ka\s)/i.test(jabatan);

/** `pejabat` hanya terisi bila tepat satu orang cocok; selain itu nama dikosongkan, tidak ditebak. */
export function cariPejabat(pegawai: Calon[]) {
  return SLOT.map((slot) => {
    let calon = pegawai.filter((p) => kepala(p.jabatan) && kata(`${p.jabatan} ${p.unit}`).includes(slot.memuat));
    const utama = slot.utamakan;
    if (utama) {
      const lebihTepat = calon.filter((p) => kata(`${p.jabatan} ${p.unit}`).includes(utama));
      if (lebihTepat.length) calon = lebihTepat;
    }
    return { ...slot, calon, pejabat: calon.length === 1 ? calon[0] : null };
  });
}

// Siapa penanda tangan laporan, ditentukan dari Jabatan di Data Pegawai. Murni, tanpa I/O.
// Susunannya mengikuti blok tanda tangan pada spreadsheet lama.
// ponytail: dua slot tetap; jadikan tabel konfigurasi bila unit lain punya blok tanda tangan sendiri.
const FTIK = /\bftik\b/;
const BAAK = /\bbaak\b/;
// Ka. Tata Usaha FTIK = Ka. BAAK FTIK; kepala tata usaha fakultas lain bukan.
const TATA_USAHA = /\b(tata ?usaha|tu)\b/;

export const SLOT = [
  {
    kunci: "kepegawaian",
    salam: "Mengetahui,",
    jabatan: "Ka. Kepegawaian",
    contoh: "Kepala Kepegawaian",
    cocok: (t: string) => /\bkepegawaian\b/.test(t),
    utamakan: null,
  },
  {
    kunci: "baak",
    salam: "Dibuat Oleh,",
    jabatan: "Ka. BAAK FTIK",
    contoh: "Ka. Tata Usaha (unit FTIK) atau Kepala BAAK",
    cocok: (t: string) => BAAK.test(t) || (TATA_USAHA.test(t) && FTIK.test(t)),
    utamakan: FTIK,
  },
] as const;

export type Calon = { id: string; nama: string; jabatan: string; unit: string };

const rapikan = (p: Calon) => `${p.jabatan} ${p.unit}`.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ");
const kepala = (jabatan: string) => /^\s*(kepala\b|ka\.|ka\s)/i.test(jabatan);

/** `pejabat` hanya terisi bila tepat satu orang cocok; selain itu nama dikosongkan, tidak ditebak. */
export function cariPejabat(pegawai: Calon[]) {
  return SLOT.map((slot) => {
    let calon = pegawai.filter((p) => kepala(p.jabatan) && slot.cocok(rapikan(p)));
    const utama = slot.utamakan;
    if (utama) {
      const lebihTepat = calon.filter((p) => utama.test(rapikan(p)));
      if (lebihTepat.length) calon = lebihTepat;
    }
    return { ...slot, calon, pejabat: calon.length === 1 ? calon[0] : null };
  });
}

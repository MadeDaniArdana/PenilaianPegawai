// Siapa penanda tangan laporan: pegawai yang Jabatan (+ unit kerja)-nya cocok dengan judul jabatan di
// blok tanda tangan. Judulnya bisa diubah Kepegawaian; yang di sini hanya bawaan. Murni, tanpa I/O.
// Enam slot tetap seperti contoh layout: kolom kiri (Mengetahui) = tiga baris pertama, kolom kanan (Dibuat Oleh)
// = tiga baris berikutnya; "Disetujui," dicetak di tengah baris kedua. Tambah slot di SLOT bila perlu penanda lain.
// `bawaan` = nama dari contoh layout, dipakai bila nama tidak diketik dan tidak ada pegawai yang cocok.
export const SLOT = [
  { kunci: "wr-kerjasama", salam: "Mengetahui,", jabatan: "Wakil Rektor Bidang Kerjasama dan Umum", bawaan: "Dr. Sampurna Dadi Riskiono, S.Kom., M.Eng." },
  { kunci: "wakil-rektor", salam: "", jabatan: "Wakil Rektor", bawaan: "Dr. H. Mahathir Muhammad, S.E., M.M." },
  { kunci: "ketua-yayasan", salam: "", jabatan: "Ketua Yayasan", bawaan: "Dewi Sukmasari, S.E., M.S.A., CA., Ak." },
  { kunci: "kepegawaian", salam: "Dibuat Oleh,", jabatan: "Ka. Kepegawaian", bawaan: "Muhammad Surono, S.Kom." },
  { kunci: "rektor", salam: "", jabatan: "Rektor", bawaan: "Dr. H. M. Nasrullah Yusuf, S.E., M.B.A." },
  { kunci: "pembina-yayasan", salam: "", jabatan: "Pembina Yayasan", bawaan: "Hj. Hernaini, SS., M.Pd" },
] as const;
export const SALAM_TENGAH = "Disetujui,";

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

/** `pejabat` hanya terisi bila tepat satu orang cocok; selain itu nama dikosongkan, tidak ditebak. `namaManual` didahulukan. */
export function cariPejabat(pegawai: Calon[], judul: Record<string, string> = {}, nama: Record<string, string | null> = {}) {
  return SLOT.map((slot) => {
    const jabatan: string = judul[slot.kunci] ?? slot.jabatan;
    const calon = pegawai.filter((p) => cocok(jabatan, p));
    return { ...slot, jabatan, calon, pejabat: calon.length === 1 ? calon[0] : null, namaManual: nama[slot.kunci] ?? null };
  });
}

// Fungsi murni, tanpa I/O. Dasarnya Document Pendukung/Schema Database.md, dengan perubahan atas keputusan
// pemilik: pendidikan memakai satu jenjang dengan skor tertinggi. Komponen rekam jejak
// lainnya menjumlahkan poin tanpa batas. Total akhir dibatasi 100.
// Rumusnya sama dengan menu Nilai Kompetensi, Rekap Nilai, dan Evaluasi.
import { JENJANG } from "./jenjang";

/** Pengali "Total Nilai" kompetensi: jumlah empat subtotal berbobot x 25%. Dipakai juga oleh menu Nilai Kompetensi. */
export const PERSEN_KOMPETENSI = 25;
const dua = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

export type Konfigurasi = {
  bobot: { pendidikan: number; kompetensi: number; kinerja: number;
           /** Tidak ada pada salinan konfigurasi periode yang ditutup sebelum Kedisiplinan ada: dianggap 0. */
           kedisiplinan?: number;
           pelatihan: number; sertifikasi: number; prestasi: number; organisasi: number };
  skor: {
    pendidikan: Record<string, number>;       // S3: 100, S2: 90, ...
    levelPelatihan: Record<string, number>;   // NASIONAL: 90, ...
    levelSertifikasi: Record<string, number>;
    prestasi: Record<string, number>;         // "NASIONAL:JUARA": 80, ...
    organisasi: Record<string, number>;       // KETUA: 100, ...
  };
  ambang: { cukup: number; baik: number; sangatBaik: number }; // 45, 65, 85
};

export type ItemDiterima = {
  pendidikan: { jenjang: string }[];
  pelatihan: { kategori: string; level: string }[];
  prestasi: { level: string; hasil: string }[];
  organisasi: { peran: string }[];
};

/** Nilai Kedisiplinan (0-100) = persentase hari kerja yang dihadiri tepat waktu. */
export function nilaiKedisiplinan(hadirTepatWaktu: number, hariKerja: number) {
  return hariKerja > 0 ? dua(Math.min(100, (hadirTepatWaktu / hariKerja) * 100)) : 0;
}

const jumlah = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

export function tingkat(n: number, a: Konfigurasi["ambang"]): 0 | 1 | 2 | 3 {
  return n >= a.sangatBaik ? 3 : n >= a.baik ? 2 : n >= a.cukup ? 1 : 0;
}

export function hitungPenilaian(
  item: ItemDiterima,
  kinerja: { progja: number; kuesioner: number },
  cfg: Konfigurasi,
  kedisiplinan = 0,
) {
  const s = cfg.skor;
  const b = cfg.bobot;

  const jenjangDiterima = new Set(item.pendidikan.map((p) => p.jenjang));
  let jenjangPendidikan: string | null = null;
  let nPendidikan = 0;
  for (const jenjang of Object.keys(JENJANG)) {
    const skor = s.pendidikan[jenjang];
    if (jenjangDiterima.has(jenjang) && skor !== undefined && (jenjangPendidikan === null || skor > nPendidikan)) {
      jenjangPendidikan = jenjang;
      nPendidikan = skor;
    }
  }

  const pelatihan = item.pelatihan.filter((p) => p.kategori !== "SERTIFIKASI_KOMPETENSI");
  const sertifikasi = item.pelatihan.filter((p) => p.kategori === "SERTIFIKASI_KOMPETENSI");

  const nPelatihan = jumlah(pelatihan.map((p) => s.levelPelatihan[p.level] ?? 0));
  const nSertifikasi = jumlah(sertifikasi.map((p) => s.levelSertifikasi[p.level] ?? 0));
  const nPrestasi = jumlah(item.prestasi.map((p) => s.prestasi[`${p.level}:${p.hasil}`] ?? 0));
  const nOrganisasi = jumlah(item.organisasi.map((o) => s.organisasi[o.peran] ?? 0));

  // Nilai kompetensi = jumlah (poin x bobot) keempat komponen x 25%, sama dengan "Total Nilai (25%)" di menu Nilai Kompetensi.
  const subtotal =
    (b.pelatihan * nPelatihan + b.sertifikasi * nSertifikasi +
     b.prestasi * nPrestasi + b.organisasi * nOrganisasi) / 100;
  const nKompetensi = (subtotal * PERSEN_KOMPETENSI) / 100;

  const nKinerja = (kinerja.progja + kinerja.kuesioner) / 2;
  // Tiap komponen (pendidikan, kompetensi, kinerja, kedisiplinan) dibulatkan ke dua desimal sebelum dijumlahkan, seperti tabel di Rekap Nilai dan Evaluasi.
  const total = dua(
    Math.min(100, dua((b.pendidikan * nPendidikan) / 100) + dua((b.kompetensi * nKompetensi) / 100) + dua((b.kinerja * nKinerja) / 100) + dua(((b.kedisiplinan ?? 0) * kedisiplinan) / 100)),
  );
  const potensi = (nPendidikan + nKompetensi) / 2;

  const idxPotensi = tingkat(potensi, cfg.ambang);
  const idxKinerja = tingkat(nKinerja, cfg.ambang);
  const jumlahIdx = idxPotensi + idxKinerja; // 0..6
  const kategoriTalenta =
    jumlahIdx <= 1 ? "SANGAT_RENDAH" : jumlahIdx === 2 ? "RENDAH" :
    jumlahIdx === 3 ? "SEDANG" : jumlahIdx === 4 ? "TINGGI" : "SANGAT_TINGGI";
  const predikat = ["KURANG_BAIK", "CUKUP_BAIK", "BAIK", "SANGAT_BAIK"][tingkat(total, cfg.ambang)];

  return { jenjangPendidikan, nPendidikan, nPelatihan, nSertifikasi, nPrestasi, nOrganisasi,
           nKompetensi, nKinerja, nKedisiplinan: kedisiplinan, total, potensi, predikat, idxPotensi, idxKinerja, kategoriTalenta };
}

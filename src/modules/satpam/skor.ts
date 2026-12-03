// Aturan penilaian satpam. Murni, tanpa I/O. Semua norma ada di sini supaya mudah disesuaikan.
//
// Tes Fisik mengikuti "Tes Evaluasi Fisik Satuan Pengamanan (SATPAM)": enam tes, masing-masing dinilai 5 (Sangat
// Baik) sampai 1 (Kurang Sekali) menurut norma putra. Skor Tes Fisik = (jumlah poin / 3) x 10, maksimal 100.
//
// ASUMSI untuk bagian yang ambigu di lembar norma (ubah di sini bila pemilik berpendapat lain):
// - Nilai yang jatuh di celah antar-rentang (mis. 3,0 s.d. 3,1 detik) dihitung sesuai batas yang berhasil dipenuhi:
//   tes "makin kecil makin baik" harus <= batas atas pita, tes "makin besar makin baik" harus >= batas bawah pita.
// - Sprint 20 m, pita Cukup tertulis "4.4 - 4.3": dibaca <= 4,4 detik. Kurang Sekali tertulis ">4.6": dibaca > 4,5.
// - Wall Sit, pita Kurang Sekali tertulis ">60 detik": dibaca < 60 detik.
// - Kategori Skor Penilaian: Baik tertulis 70-79, tetapi Sangat Baik > 85: Baik dibaca 70 sampai 85.
// - Tes yang belum diinput dihitung 0 poin.
//
// Bela Diri (ASUMSI, belum dikonfirmasi): skor ditentukan sabuk karate; sertifikat dicatat saja.
// Driver, Azan, Kelistrikan: diceklis; ceklis = 100, tidak = 0.
// Total = rata-rata lima komponen (Tes Fisik, Bela Diri, Driver, Azan, Kelistrikan), bobot sama.

type Poin = 5 | 4 | 3 | 2 | 1;
type Pita = { poin: Poin; kategori: string; rentang: string; cocok: (n: number) => boolean };

const KATEGORI = ["Sangat Baik", "Baik", "Cukup", "Kurang", "Kurang Sekali"] as const;
/** Pita dari poin 5 ke 1; yang pertama cocok dipakai, dan nilai di luar semuanya mendapat 1. */
const pita = (rentang: [string, string, string, string, string], cocok: ((n: number) => boolean)[]): Pita[] =>
  cocok.map((c, i) => ({ poin: (5 - i) as Poin, kategori: KATEGORI[i], rentang: rentang[i], cocok: c }));

export const TES_FISIK = {
  lari20m: {
    label: "Sprint 20 m", sasaran: "Kecepatan", satuan: "detik",
    pita: pita(["< 3,0", "3,1 - 4,3", "4,4", "4,4 - 4,5", "> 4,6"], [(n) => n < 3.0, (n) => n <= 4.3, (n) => n <= 4.4, (n) => n <= 4.5, () => true]),
  },
  illinois: {
    label: "Illinois Agility", sasaran: "Kelincahan", satuan: "detik",
    pita: pita(["< 15,5", "15,6 - 16,7", "16,8 - 18,1", "18,2 - 18,3", "> 18,3"], [(n) => n < 15.5, (n) => n <= 16.7, (n) => n <= 18.1, (n) => n <= 18.3, () => true]),
  },
  wallSit: {
    label: "Wall Sit", sasaran: "Kekuatan otot kaki", satuan: "detik",
    pita: pita(["> 120", "100 - 119", "80 - 99", "60 - 79", "< 60"], [(n) => n > 120, (n) => n >= 100, (n) => n >= 80, (n) => n >= 60, () => true]),
  },
  pushUp: {
    label: "Push Up", sasaran: "Kekuatan tangan", satuan: "kali per menit",
    pita: pita(["> 41", "34 - 40", "25 - 33", "13 - 24", "< 12"], [(n) => n >= 41, (n) => n >= 34, (n) => n >= 25, (n) => n >= 13, () => true]),
  },
  sitUp: {
    label: "Sit Up", sasaran: "Kekuatan perut", satuan: "kali per menit",
    pita: pita(["> 30", "26 - 30", "20 - 25", "16 - 19", "< 15"], [(n) => n > 30, (n) => n >= 26, (n) => n >= 20, (n) => n >= 16, () => true]),
  },
  bleep: {
    label: "Bleep Test", sasaran: "Daya tahan jantung", satuan: "",
    pita: pita(["> 40,8", "36,7 - 40,2", "33,6 - 36,4", "30,2 - 33,2", "< 29,9"], [(n) => n > 40.8, (n) => n >= 36.7, (n) => n >= 33.6, (n) => n >= 30.2, () => true]),
  },
} as const;

export type KunciFisik = keyof typeof TES_FISIK;
/** Urutan tes seperti lembar norma. */
export const KUNCI_FISIK: KunciFisik[] = ["lari20m", "illinois", "wallSit", "pushUp", "sitUp", "bleep"];
export type Fisik = Record<KunciFisik, number | null>;

export const LABEL_SABUK = { PUTIH: "Putih", KUNING: "Kuning", HIJAU: "Hijau", BIRU: "Biru", COKLAT: "Coklat", HITAM: "Hitam" } as const;
/** Skor bawaan; yang berlaku dibaca dari konfigurasi satpam. */
export const SKOR_SABUK: Record<keyof typeof LABEL_SABUK, number> = { PUTIH: 50, KUNING: 60, HIJAU: 70, BIRU: 80, COKLAT: 90, HITAM: 100 };

const dua = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

/** Poin 1..5 satu tes; null bila belum diinput. */
export function poinTes(kunci: KunciFisik, nilai: number | null): Poin | null {
  if (nilai === null) return null;
  return (TES_FISIK[kunci].pita.find((p) => p.cocok(nilai)) ?? TES_FISIK[kunci].pita[4]).poin;
}

/** Kategori dari Skor Penilaian (0-100). */
export function kategoriSkor(skor: number) {
  return skor > 85 ? "Sangat Baik" : skor >= 70 ? "Baik" : skor >= 60 ? "Cukup" : skor >= 50 ? "Kurang" : "Kurang Sekali";
}

export function hasilFisik(f: Fisik) {
  const poin = Object.fromEntries(KUNCI_FISIK.map((k) => [k, poinTes(k, f[k])])) as Record<KunciFisik, Poin | null>;
  const totalPoin = Object.values(poin).reduce<number>((a, p) => a + (p ?? 0), 0);
  const skor = dua((totalPoin / 3) * 10);
  return { poin, totalPoin, skor, kategori: kategoriSkor(skor), terisi: Object.values(poin).filter((p) => p !== null).length, dari: KUNCI_FISIK.length };
}

export type MasukanNilai = Fisik & {
  sabuk: keyof typeof LABEL_SABUK | null;
  driver: boolean;
  adzan: boolean;
  kelistrikan: boolean;
};

export type BobotKompetensiSatpam = { tesFisik: number; belaDiri: number; driver: number; azan: number; kelistrikan: number };

/**
 * Nilai kompetensi satpam (0-100). Dengan `bobot`: rata-rata berbobot lima komponen; tanpa bobot: rata-rata biasa.
 * `skorSabuk` = skor bela diri karate dari konfigurasi.
 */
export function hitungNilaiSatpam(n: MasukanNilai, opsi: { bobot?: BobotKompetensiSatpam; skorSabuk?: Record<string, number> } = {}) {
  const fisik = hasilFisik(n);
  const beladiri = n.sabuk ? (opsi.skorSabuk ?? SKOR_SABUK)[n.sabuk] ?? 0 : 0;
  const driver = n.driver ? 100 : 0;
  const adzan = n.adzan ? 100 : 0;
  const kelistrikan = n.kelistrikan ? 100 : 0;
  const b = opsi.bobot;
  const jumlahBobot = b ? b.tesFisik + b.belaDiri + b.driver + b.azan + b.kelistrikan : 0;
  const total = b
    ? jumlahBobot > 0
      ? dua((fisik.skor * b.tesFisik + beladiri * b.belaDiri + driver * b.driver + adzan * b.azan + kelistrikan * b.kelistrikan) / jumlahBobot)
      : 0
    : dua((fisik.skor + beladiri + driver + adzan + kelistrikan) / 5);
  return { fisik, beladiri, driver, adzan, kelistrikan, total };
}

export const PREDIKAT = ["KURANG_BAIK", "CUKUP_BAIK", "BAIK", "SANGAT_BAIK"] as const;
export const LABEL_TIM = {
  TIM_A: "Tim A (Gedung A, GSG, Indoor, dan Masjid)",
  TIM_B: "Tim B (ICT dan Taman Masjid)",
  TIM_C: "Tim C (Rektorat, Gedung B, dan PU)",
  TIM_D: "Tim D (Gedong Meneng)",
} as const;
export const NAMA_TIM = { TIM_A: "Tim A", TIM_B: "Tim B", TIM_C: "Tim C", TIM_D: "Tim D" } as const;
export const LABEL_JABATAN = { PJ_WILAYAH: "PJ Wilayah", ANGGOTA: "Anggota" } as const;

/** Jenis data kompetensi di Rekam Jejak Satpam. Bukti (unggahan) tidak wajib untuk semuanya. */
export const LABEL_KOMPETENSI = { TES_FISIK: "Tes Fisik", BELA_DIRI: "Bela Diri", DRIVER: "Driver", AZAN: "Azan", KELISTRIKAN: "Kelistrikan" } as const;
export const CONTOH_KOMPETENSI: Record<keyof typeof LABEL_KOMPETENSI, string> = {
  TES_FISIK: "Contoh: Hasil tes fisik 2026, skor 80",
  BELA_DIRI: "Contoh: Karate sabuk hitam Dan 1",
  DRIVER: "Contoh: SIM C, bisa mengemudi mobil",
  AZAN: "Contoh: Muazin masjid kampus",
  KELISTRIKAN: "Contoh: Sertifikat teknisi listrik",
};

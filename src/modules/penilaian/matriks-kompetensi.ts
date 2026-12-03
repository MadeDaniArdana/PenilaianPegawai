// Matriks seperti lembar "NILAI KOMPETENSI": baris = variabel dan level, kolom = pegawai. Murni, tanpa I/O.
import { PERSEN_KOMPETENSI } from "@/lib/scoring/engine";
import type { rincianKompetensi } from "./rincian";

/** Pengali baris "Total Nilai" di menu Nilai Kompetensi dan ekspornya; sama dengan rumus mesin penilaian. */
export const PERSEN_NILAI = PERSEN_KOMPETENSI;

type Sel = { jumlah: number; nilai: number };

export type Matriks = {
  orang: { nama: string; jabatan: string; unit: string }[];
  kelompok: {
    nama: string;
    persen: number;
    baris: { label: string; skor: number; isi: Sel[] }[];
    jumlah: Sel[];
    /** Jumlah nilai x bobot, per pegawai. */
    total: number[];
  }[];
  pendidikan: { nilai: number; total: number }[];
  /** Jumlah total keempat kelompok per pegawai (sudah dikali bobot). */
  akhir: number[];
  /** Baris "Total Nilai (25%)": `akhir` x persen ini. */
  persenAkhir: number;
  akhirPersen: number[];
};

export function matriksKompetensi(
  orang: Matriks["orang"],
  rincian: ReturnType<typeof rincianKompetensi>[],
): Matriks {
  // Susunan baris sama untuk semua pegawai; ambil dari yang pertama.
  const kelompok = (rincian.length ? rincian[0].kelompok : []).map((contoh, k) => {
    const milik = rincian.map((r) => r.kelompok[k]);
    const jumlah = milik.map((m) => ({
      jumlah: m.baris.reduce((a, b) => a + b.jumlah, 0),
      nilai: m.baris.reduce((a, b) => a + b.poin, 0),
    }));
    return {
      nama: contoh.nama,
      persen: contoh.bobot,
      baris: contoh.baris.map((b, i) => ({
        label: b.label,
        skor: b.skor,
        isi: milik.map((m) => ({ jumlah: m.baris[i].jumlah, nilai: m.baris[i].poin })),
      })),
      jumlah,
      total: jumlah.map((j) => (j.nilai * contoh.bobot) / 100),
    };
  });
  const akhir = orang.map((_, i) => kelompok.reduce((a, k) => a + k.total[i], 0));
  const persenAkhir = PERSEN_NILAI;
  // Pendidikan tidak tampil di menu Nilai Kompetensi; hanya Rekap yang masih memakainya.
  const pendidikan = rincian.map((r) => ({ nilai: r.pendidikan.nilai, total: (r.pendidikan.nilai * r.pendidikan.bobot) / 100 }));
  return { orang, kelompok, pendidikan, akhir, persenAkhir, akhirPersen: akhir.map((n) => (n * persenAkhir) / 100) };
}

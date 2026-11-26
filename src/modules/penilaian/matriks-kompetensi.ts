// Matriks seperti lembar "NILAI KOMPETENSI": baris = variabel dan level, kolom = pegawai. Murni, tanpa I/O.
import type { rincianKompetensi } from "./rincian";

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
  /** Jumlah semua total per pegawai (pendidikan + kompetensi, sudah dikali bobot). */
  akhir: number[];
  /** Baris "NILAI (60%)" pada lembar: `akhir` x persen ini (bobot pendidikan + kompetensi). */
  persenAkhir: number;
  akhirPersen: number[];
};

export function matriksKompetensi(
  orang: Matriks["orang"],
  rincian: ReturnType<typeof rincianKompetensi>[],
): Matriks {
  const susun = (r: (typeof rincian)[number]) => [{ nama: "Pendidikan", ...r.pendidikan }, ...r.kelompok];
  // Susunan baris sama untuk semua pegawai; ambil dari yang pertama.
  const kelompok = (rincian.length ? susun(rincian[0]) : []).map((contoh, k) => {
    const milik = rincian.map((r) => susun(r)[k]);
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
  // Pendidikan + empat variabel kompetensi; dengan bobot bawaan 15 + 45 = 60.
  const persenAkhir = rincian.length ? rincian[0].pendidikan.bobot + rincian[0].kelompok.reduce((a, k) => a + k.bobot, 0) : 0;
  return { orang, kelompok, akhir, persenAkhir, akhirPersen: akhir.map((n) => (n * persenAkhir) / 100) };
}

import type { BarisNilai } from "./queries";

export const URUTAN = { total: "Total nilai", kompetensi: "Nilai kompetensi" } as const;
export type Urut = keyof typeof URUTAN;

export const bacaUrut = (v?: string): Urut => (v === "kompetensi" ? "kompetensi" : "total");
export const nilaiUrut = (r: BarisNilai, urut: Urut) => (urut === "total" ? r.total : r.nilaiKompetensi);

/** Tertinggi dulu; seri diurutkan nama. Total tidak bermakna tanpa nilai kinerja, jadi baris itu dikeluarkan. */
export function peringkat(rows: BarisNilai[], urut: Urut) {
  return rows
    .filter((r) => urut === "kompetensi" || r.adaKinerja)
    .sort((a, b) => nilaiUrut(b, urut) - nilaiUrut(a, urut) || a.nama.localeCompare(b.nama, "id"));
}

/** Tidak ada orang yang masuk dua daftar sekaligus, juga saat pegawainya kurang dari 2n. */
export function teratasTerbawah<T>(urutan: T[], n = 5) {
  const atas = Math.min(n, Math.ceil(urutan.length / 2));
  const bawah = Math.min(n, urutan.length - atas);
  return {
    teratas: urutan.slice(0, atas),
    /** Dari yang paling bawah. */
    terbawah: urutan.slice(urutan.length - bawah).reverse(),
  };
}

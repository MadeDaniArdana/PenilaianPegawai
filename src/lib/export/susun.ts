/** Rentang [awal, akhir] dari nilai berurutan yang sama. */
export function rentangSama(nilai: string[]): [number, number][] {
  const hasil: [number, number][] = [];
  nilai.forEach((v, i) => {
    if (i && nilai[i - 1] === v) hasil[hasil.length - 1][1] = i;
    else hasil.push([i, i]);
  });
  return hasil;
}

/**
 * Pecahan baris untuk PDF: tiap pecahan tidak boleh terpotong halaman, jadi sel gabungannya utuh.
 * Satu tahun dijaga utuh bila muat; bila tidak, dipecah per semester lalu per `maks` baris.
 */
export function pecah(baris: number[], kunci: (i: number, tingkat: number) => string, gabung: number, maks: number): number[][] {
  const per = (daftar: number[], tingkat: number): number[][] => {
    if (daftar.length <= maks) return [daftar];
    if (tingkat >= gabung) {
      return Array.from({ length: Math.ceil(daftar.length / maks) }, (_, i) => daftar.slice(i * maks, (i + 1) * maks));
    }
    return rentangSama(daftar.map((i) => kunci(i, tingkat))).flatMap(([a, z]) => per(daftar.slice(a, z + 1), tingkat + 1));
  };
  if (!gabung) return baris.map((i) => [i]);
  return rentangSama(baris.map((i) => kunci(i, 0))).flatMap(([a, z]) => per(baris.slice(a, z + 1), 1));
}

// ponytail: hitungan di memori satu proses; pindah ke database bila app dijalankan lebih dari satu replika.
const JENDELA_MS = 15 * 60_000;
const MAKS = 5;
const gagal = new Map<string, { n: number; sampai: number }>();

export function terkunci(kunci: string, kini = Date.now()): boolean {
  const c = gagal.get(kunci);
  if (c && c.sampai <= kini) gagal.delete(kunci);
  return (gagal.get(kunci)?.n ?? 0) >= MAKS;
}

export function catatGagal(kunci: string, kini = Date.now()) {
  if (gagal.size > 10_000) gagal.clear();
  const c = gagal.get(kunci);
  gagal.set(kunci, c && c.sampai > kini ? { n: c.n + 1, sampai: c.sampai } : { n: 1, sampai: kini + JENDELA_MS });
}

/**
 * Kunci per akun, bukan per akun + IP: header x-forwarded-for bisa diisi bebas oleh penyerang, jadi
 * setiap variasi header dulu dihitung sebagai orang baru dan tebakan sandi tidak pernah terkunci.
 * Harganya: sandi salah 5x dari mana pun mengunci akun itu 15 menit.
 */
export const kunciLogin = (identitas: string) => `akun:${identitas.trim().toLowerCase()}`;

export const hapusGagal = (kunci: string) => void gagal.delete(kunci);

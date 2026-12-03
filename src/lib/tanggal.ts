// Kolom @db.Date disimpan sebagai tengah malam UTC, jadi tanggal murni dibaca dengan getUTC*.
const dua = (n: number) => String(n).padStart(2, "0");

export function formatTanggal(d: Date | null | undefined): string {
  return d ? `${dua(d.getUTCDate())}/${dua(d.getUTCMonth() + 1)}/${d.getUTCFullYear()}` : "-";
}

/** dd/mm/yyyy -> Date (UTC), atau null bila format atau tanggalnya tidak valid. */
export function parseTanggal(teks: string): Date | null {
  const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(teks.trim());
  if (!m) return null;
  const [, hari, bulan, tahun] = m.map(Number);
  const d = new Date(Date.UTC(tahun, bulan - 1, hari));
  const valid = tahun >= 1900 && d.getUTCDate() === hari && d.getUTCMonth() === bulan - 1;
  return valid ? d : null;
}

/** Selisih mulai -> sekarang, mis. "2 tahun 3 bulan". Keduanya tengah malam UTC. */
export function masaKerja(mulai: Date, sekarang: Date = hariIni()): string {
  let bulan = (sekarang.getUTCFullYear() - mulai.getUTCFullYear()) * 12 + sekarang.getUTCMonth() - mulai.getUTCMonth();
  if (sekarang.getUTCDate() < mulai.getUTCDate()) bulan--;
  if (bulan < 0) return "-";
  const [t, b] = [Math.floor(bulan / 12), bulan % 12];
  return [t && `${t} tahun`, (b || !t) && `${b} bulan`].filter(Boolean).join(" ");
}

/** Usia penuh dalam tahun pada tanggal `sekarang`. */
export function usia(lahir: Date, sekarang: Date = hariIni()): number {
  let t = sekarang.getUTCFullYear() - lahir.getUTCFullYear();
  if (sekarang.getUTCMonth() < lahir.getUTCMonth() || (sekarang.getUTCMonth() === lahir.getUTCMonth() && sekarang.getUTCDate() < lahir.getUTCDate())) t--;
  return t;
}

/** Hari ini menurut Asia/Jakarta, sebagai tengah malam UTC. */
export function hariIni(sekarang = new Date()): Date {
  const iso = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(sekarang);
  return new Date(`${iso}T00:00:00Z`);
}

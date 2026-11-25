/** Preferensi tampilan; disimpan di cookie agar server menggambar keadaan yang sama (tanpa berkedip). */
export function simpanKue(nama: string, nilai: string) {
  document.cookie = `${nama}=${encodeURIComponent(nilai)}; path=/; max-age=31536000; samesite=lax`;
}

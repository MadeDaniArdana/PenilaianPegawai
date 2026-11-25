// Tampilan jabatan = jabatan + unit kerja ("Staf Tata Usaha" di FEB -> "Staf Tata Usaha FEB").
// Di database keduanya tetap terpisah karena unit kerja dipakai untuk filter dan rata-rata per unit.
const kata = (t: string) => ` ${t.toLowerCase().replaceAll("&", " dan ").replace(/[^\p{L}\p{N}]+/gu, " ").trim()} `;

export function jabatanLengkap(jabatan: string, unit: string) {
  // Unit yang sudah tertulis di jabatan ("Kepala BAAK", "Ka. TU, FTIK") tidak diulang.
  return kata(jabatan).includes(kata(unit)) ? jabatan : `${jabatan} ${unit}`;
}

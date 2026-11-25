// Label tampilan. Urutan array = indeks tingkat (0..3) dari mesin penilaian.
export const LABEL_PREDIKAT = {
  KURANG_BAIK: "Kurang Baik",
  CUKUP_BAIK: "Cukup Baik",
  BAIK: "Baik",
  SANGAT_BAIK: "Sangat Baik",
} as const;

export const TINGKAT_POTENSI = ["KURANG", "CUKUP", "BAIK", "SANGAT_BAIK"] as const;
export const TINGKAT_KINERJA = ["RENDAH", "SEDANG", "TINGGI", "SANGAT_TINGGI"] as const;

export const LABEL_POTENSI = { KURANG: "Kurang", CUKUP: "Cukup", BAIK: "Baik", SANGAT_BAIK: "Sangat Baik" } as const;
export const LABEL_KINERJA = { RENDAH: "Rendah", SEDANG: "Sedang", TINGGI: "Tinggi", SANGAT_TINGGI: "Sangat Tinggi" } as const;

export const angka = (n: number | null | undefined) =>
  n === null || n === undefined ? "-" : n.toLocaleString("id-ID", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

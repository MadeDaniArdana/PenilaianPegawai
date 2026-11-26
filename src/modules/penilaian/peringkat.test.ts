import { describe, expect, it } from "vitest";
import { hitungPenilaian, type Konfigurasi } from "@/lib/scoring/engine";
import { peringkat, teratasTerbawah } from "./peringkat";
import type { BarisNilai } from "./queries";
import { matriksKompetensi } from "./matriks-kompetensi";
import { rincianKompetensi } from "./rincian";

const b = (nama: string, total: number, nilaiKompetensi: number, adaKinerja = true) =>
  ({ nama, total, nilaiKompetensi, adaKinerja }) as BarisNilai;

describe("peringkat", () => {
  const rows = [b("C", 50, 10), b("A", 80, 20), b("B", 80, 30), b("D", 99, 5, false)];

  it("mengurutkan tertinggi dulu, seri menurut nama, tanpa kinerja tidak ikut total", () => {
    expect(peringkat(rows, "total").map((r) => r.nama)).toEqual(["A", "B", "C"]);
    expect(peringkat(rows, "kompetensi").map((r) => r.nama)).toEqual(["B", "A", "C", "D"]);
  });

  it("teratas dan terbawah tidak pernah tumpang tindih", () => {
    expect(teratasTerbawah([1, 2, 3])).toEqual({ teratas: [1, 2], terbawah: [3] });
    expect(teratasTerbawah([])).toEqual({ teratas: [], terbawah: [] });
    const { teratas, terbawah } = teratasTerbawah(Array.from({ length: 12 }, (_, i) => i));
    expect(teratas).toEqual([0, 1, 2, 3, 4]);
    expect(terbawah).toEqual([11, 10, 9, 8, 7]);
  });
});

it("rincian kompetensi menjumlah per level dan nilainya sama dengan mesin penilaian", () => {
  const skor = { NASIONAL: 90, LOKAL: 70 };
  const cfg: Konfigurasi = {
    bobot: { pendidikan: 15, kompetensi: 45, kinerja: 40, pelatihan: 10, sertifikasi: 15, prestasi: 10, organisasi: 10 },
    skor: { pendidikan: { S1: 80 }, levelPelatihan: skor, levelSertifikasi: skor, prestasi: {}, organisasi: { ANGGOTA: 50 } },
    ambang: { cukup: 45, baik: 65, sangatBaik: 85 },
  };
  const item = {
    pendidikan: [{ jenjang: "S1" }],
    pelatihan: [
      { kategori: "INTERNAL", level: "LOKAL" },
      { kategori: "EKSTERNAL", level: "LOKAL" },
      { kategori: "SERTIFIKASI_KOMPETENSI", level: "NASIONAL" },
    ],
    prestasi: [],
    organisasi: [{ peran: "ANGGOTA" }],
  };
  const r = rincianKompetensi(item, cfg);
  expect(r.kelompok.map((k) => k.poin)).toEqual([140, 90, 0, 50]);
  expect(r.kompetensi).toBe(hitungPenilaian(item, { progja: 0, kuesioner: 0 }, cfg).nKompetensi);

  const m = matriksKompetensi([{ nama: "A", jabatan: "Staf", unit: "FTIK" }], [r]);
  expect(m.kelompok.map((k) => [k.nama, k.persen, k.jumlah[0].nilai, k.total[0]])).toEqual([
    ["Pendidikan", 15, 80, 12],
    ["Pelatihan", 10, 140, 14],
    ["Sertifikasi Profesi", 15, 90, 13.5],
    ["Prestasi", 10, 0, 0],
    ["Organisasi / Kepanitiaan", 10, 50, 5],
  ]);
  // Baris terakhir = pendidikan x bobot + kompetensi x bobot, sama dengan mesin penilaian.
  expect(m.akhir[0]).toBeCloseTo(12 + (r.kompetensi * 45) / 100, 6);
  // Baris "NILAI (60%)" seperti di lembar.
  expect(m.persenAkhir).toBe(60);
  expect(m.akhirPersen[0]).toBeCloseTo(m.akhir[0] * 0.6, 6);
});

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
    bobot: { pendidikan: 15, kompetensi: 25, kinerja: 40, kedisiplinan: 20, pelatihan: 5, sertifikasi: 10, prestasi: 5, organisasi: 5 },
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
    ["Pelatihan", 5, 140, 7],
    ["Sertifikasi Profesi", 10, 90, 9],
    ["Prestasi", 5, 0, 0],
    ["Organisasi / Kepanitiaan", 5, 50, 2.5],
  ]);
  // Total Nilai (25%) = nilai kompetensi mesin penilaian.
  expect(m.akhirPersen[0]).toBeCloseTo(r.kompetensi, 6);
  expect(m.pendidikan[0]).toEqual({ nilai: 80, total: 12 });
  expect(m.persenAkhir).toBe(25);
  expect(m.akhirPersen[0]).toBeCloseTo(m.akhir[0] * 0.25, 6);

  const contoh = rincianKompetensi(
    {
      pendidikan: [{ jenjang: "S3" }, { jenjang: "S1" }, { jenjang: "SMA" }],
      pelatihan: item.pelatihan.slice(1),
      prestasi: [{ level: "NASIONAL", hasil: "JUARA" }],
      organisasi: [{ peran: "BENDAHARA" }],
    },
    {
      ...cfg,
      skor: {
        ...cfg.skor,
        pendidikan: { S3: 100, S1: 80, SMA: 60 },
        prestasi: { "NASIONAL:JUARA": 80 },
        organisasi: { BENDAHARA: 70 },
      },
    },
  );
  const hasil = matriksKompetensi(m.orang, [contoh]);
  expect(hasil.pendidikan[0]).toEqual({ nilai: 100, total: 15 });
  expect(hasil.kelompok.map((k) => k.total[0])).toEqual([3.5, 9, 4, 3.5]);
  expect(hasil.akhir[0]).toBe(20);
  expect(hasil.akhirPersen[0]).toBeCloseTo(5);
});

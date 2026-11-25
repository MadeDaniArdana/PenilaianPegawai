import { describe, expect, it } from "vitest";
import { hitungPenilaian, tingkat, type Konfigurasi } from "./engine";

const level = { INTERNASIONAL: 100, NASIONAL: 90, REGIONAL: 80, LOKAL: 70 };
const cfg: Konfigurasi = {
  bobot: { pendidikan: 15, kompetensi: 45, kinerja: 40, pelatihan: 10, sertifikasi: 15, prestasi: 10, organisasi: 10 },
  plafon: { pelatihan: 300, sertifikasi: 300, prestasi: 300, organisasi: 300 },
  skor: {
    pendidikan: { S3: 100, S2: 90, S1: 80, D3: 70, SMA: 60 },
    levelPelatihan: level,
    levelSertifikasi: level,
    prestasi: { "NASIONAL:JUARA": 80 },
    organisasi: { KETUA: 100, ANGGOTA: 50 },
  },
  ambang: { cukup: 45, baik: 65, sangatBaik: 85 },
};

describe("hitungPenilaian", () => {
  it("kasus uji acuan Schema Database.md", () => {
    const h = hitungPenilaian(
      {
        pendidikan: [{ jenjang: "S1" }],
        pelatihan: [
          { kategori: "INTERNAL", level: "LOKAL" },
          { kategori: "EKSTERNAL", level: "LOKAL" },
          { kategori: "EKSTERNAL", level: "NASIONAL" },
          { kategori: "SERTIFIKASI_KOMPETENSI", level: "NASIONAL" },
        ],
        prestasi: [],
        organisasi: [{ peran: "ANGGOTA" }, { peran: "ANGGOTA" }, { peran: "ANGGOTA" }],
      },
      { progja: 100, kuesioner: 75 },
      cfg,
    );
    expect(h.nPendidikan).toBe(80);
    expect(h.nPelatihan).toBeCloseTo(76.67, 2);
    expect(h.nSertifikasi).toBeCloseTo(30, 2);
    expect(h.nPrestasi).toBe(0);
    expect(h.nOrganisasi).toBeCloseTo(50, 2);
    expect(h.nKompetensi).toBeCloseTo(38.15, 2);
    expect(h.nKinerja).toBe(87.5);
    expect(h.total.toFixed(2)).toBe("64.17");
    expect(h.predikat).toBe("CUKUP_BAIK");
    expect(h.potensi.toFixed(2)).toBe("59.07");
    expect(h.idxPotensi).toBe(1);
    expect(h.idxKinerja).toBe(3);
    expect(h.kategoriTalenta).toBe("TINGGI");
  });

  it("tanpa item: nol, bukan NaN", () => {
    const h = hitungPenilaian({ pendidikan: [], pelatihan: [], prestasi: [], organisasi: [] }, { progja: 0, kuesioner: 0 }, cfg);
    expect(h.total).toBe(0);
    expect(h.predikat).toBe("KURANG_BAIK");
    expect(h.kategoriTalenta).toBe("SANGAT_RENDAH");
  });

  it("nilai variabel dibatasi 100 dan jenjang tanpa skor tidak dihitung", () => {
    const h = hitungPenilaian(
      {
        pendidikan: [{ jenjang: "D1" }],
        pelatihan: [],
        prestasi: [],
        organisasi: Array.from({ length: 5 }, () => ({ peran: "KETUA" })),
      },
      { progja: 100, kuesioner: 100 },
      cfg,
    );
    expect(h.nOrganisasi).toBe(100);
    expect(h.nPendidikan).toBe(0);
  });

  it("semua komponen melebihi batas: total tepat 100, tidak lebih", () => {
    const h = hitungPenilaian(
      {
        pendidikan: [{ jenjang: "S3" }, { jenjang: "S2" }],
        pelatihan: Array.from({ length: 20 }, (_, i) => ({
          kategori: i % 2 ? "SERTIFIKASI_KOMPETENSI" : "INTERNAL",
          level: "INTERNASIONAL",
        })),
        prestasi: Array.from({ length: 20 }, () => ({ level: "NASIONAL", hasil: "JUARA" })),
        organisasi: Array.from({ length: 20 }, () => ({ peran: "KETUA" })),
      },
      { progja: 100, kuesioner: 100 },
      cfg,
    );
    expect(h.nKompetensi).toBe(100);
    expect(h.total).toBe(100);
  });

  it("batas ambang predikat", () => {
    expect([44.99, 45, 65, 85].map((n) => tingkat(n, cfg.ambang))).toEqual([0, 1, 2, 3]);
  });
});

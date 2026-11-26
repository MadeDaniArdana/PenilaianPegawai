import { describe, expect, it } from "vitest";
import { hitungPenilaian, tingkat, type Konfigurasi } from "./engine";

const level = { INTERNASIONAL: 100, NASIONAL: 90, REGIONAL: 80, LOKAL: 70 };
const cfg: Konfigurasi = {
  bobot: { pendidikan: 15, kompetensi: 45, kinerja: 40, pelatihan: 10, sertifikasi: 15, prestasi: 10, organisasi: 10 },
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
  // Masukan sama dengan kasus acuan Schema Database.md (yang dulu 64,17), dengan rumus tanpa batas komponen.
  it("kasus uji acuan", () => {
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
    expect([h.nPendidikan, h.nPelatihan, h.nSertifikasi, h.nPrestasi, h.nOrganisasi]).toEqual([80, 230, 90, 0, 150]);
    expect(h.nKompetensi).toBeCloseTo(114.44, 2);
    expect(h.nKinerja).toBe(87.5);
    // 80 x 15% + 230 x 10% + 90 x 15% + 150 x 10% + 87,5 x 40%
    expect(h.total.toFixed(2)).toBe("98.50");
    expect(h.predikat).toBe("SANGAT_BAIK");
    expect(h.potensi.toFixed(2)).toBe("97.22");
    expect([h.idxPotensi, h.idxKinerja, h.kategoriTalenta]).toEqual([3, 3, "SANGAT_TINGGI"]);
  });

  it("pendidikan dijumlahkan semua jenjang dan boleh lebih dari 100", () => {
    const h = hitungPenilaian(
      { pendidikan: [{ jenjang: "S3" }, { jenjang: "SMA" }], pelatihan: [], prestasi: [], organisasi: [] },
      { progja: 0, kuesioner: 0 },
      cfg,
    );
    expect(h.nPendidikan).toBe(160);
    expect(h.total).toBe(24);
  });

  it("tanpa item: nol, bukan NaN", () => {
    const h = hitungPenilaian({ pendidikan: [], pelatihan: [], prestasi: [], organisasi: [] }, { progja: 0, kuesioner: 0 }, cfg);
    expect(h.total).toBe(0);
    expect(h.predikat).toBe("KURANG_BAIK");
    expect(h.kategoriTalenta).toBe("SANGAT_RENDAH");
  });

  it("komponen tidak dibatasi dan jenjang tanpa skor tidak dihitung", () => {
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
    expect(h.nOrganisasi).toBe(500);
    expect(h.nPendidikan).toBe(0);
  });

  it("komponen jauh di atas 100: total tetap tepat 100", () => {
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
    expect(h.nPendidikan).toBe(190);
    expect(h.nKompetensi).toBeGreaterThan(100);
    expect(h.total).toBe(100);
  });

  it("batas ambang predikat", () => {
    expect([44.99, 45, 65, 85].map((n) => tingkat(n, cfg.ambang))).toEqual([0, 1, 2, 3]);
  });
});

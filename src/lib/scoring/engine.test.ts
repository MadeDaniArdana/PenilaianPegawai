import { describe, expect, it } from "vitest";
import { hitungPenilaian, nilaiKedisiplinan, tingkat, type Konfigurasi } from "./engine";

const level = { INTERNASIONAL: 100, NASIONAL: 90, REGIONAL: 80, LOKAL: 70 };
const cfg: Konfigurasi = {
  bobot: { pendidikan: 15, kompetensi: 25, kinerja: 40, kedisiplinan: 20, pelatihan: 5, sertifikasi: 10, prestasi: 5, organisasi: 5 },
  skor: {
    pendidikan: { S3: 100, S2: 90, S1: 80, D3: 70, SMA: 60 },
    levelPelatihan: level,
    levelSertifikasi: level,
    prestasi: { "NASIONAL:JUARA": 80 },
    organisasi: { KETUA: 100, ANGGOTA: 50 },
  },
  ambang: { cukup: 45, baik: 65, sangatBaik: 85 },
};

describe("nilaiKedisiplinan", () => {
  it("persentase hadir tepat waktu, dibatasi 0-100", () => {
    expect(nilaiKedisiplinan(18, 20)).toBe(90);
    expect(nilaiKedisiplinan(25, 20)).toBe(100);
    expect(nilaiKedisiplinan(0, 0)).toBe(0);
  });
});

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
      90,
    );
    expect([h.nPendidikan, h.nPelatihan, h.nSertifikasi, h.nPrestasi, h.nOrganisasi]).toEqual([80, 230, 90, 0, 150]);
    expect(h.nKompetensi).toBeCloseTo(7, 3); // (11,5 + 9 + 0 + 7,5) x 25%
    expect(h.nKinerja).toBe(87.5);
    // 80 x 15% + 7 x 25% + 87,5 x 40% + 90 x 20% = 12 + 1,75 + 35 + 18
    expect(h.total.toFixed(2)).toBe("66.75");
    expect(h.predikat).toBe("BAIK");
    expect(h.potensi.toFixed(2)).toBe("43.50");
    expect([h.idxPotensi, h.idxKinerja, h.kategoriTalenta]).toEqual([0, 3, "SEDANG"]);
  });

  it("pendidikan memakai satu jenjang dengan skor konfigurasi tertinggi", () => {
    const h = hitungPenilaian(
      { pendidikan: [{ jenjang: "S3" }, { jenjang: "SMA" }, { jenjang: "SMA" }], pelatihan: [], prestasi: [], organisasi: [] },
      { progja: 0, kuesioner: 0 },
      { ...cfg, skor: { ...cfg.skor, pendidikan: { S3: 80, SMA: 90 } } },
    );
    expect(h.jenjangPendidikan).toBe("SMA");
    expect(h.nPendidikan).toBe(90);
    expect(h.total).toBe(13.5);
  });

  it("tanpa item: nol, bukan NaN", () => {
    const h = hitungPenilaian({ pendidikan: [], pelatihan: [], prestasi: [], organisasi: [] }, { progja: 0, kuesioner: 0 }, cfg);
    expect(h.total).toBe(0);
    expect(h.predikat).toBe("KURANG_BAIK");
    expect(h.kategoriTalenta).toBe("SANGAT_RENDAH");
  });

  it("jenjang lama dikecualikan meski masih memiliki skor", () => {
    const h = hitungPenilaian(
      {
        pendidikan: [{ jenjang: "D1" }, { jenjang: "D2" }, { jenjang: "D4" }],
        pelatihan: [],
        prestasi: [],
        organisasi: Array.from({ length: 5 }, () => ({ peran: "KETUA" })),
      },
      { progja: 100, kuesioner: 100 },
      { ...cfg, skor: { ...cfg.skor, pendidikan: { D1: 90, D2: 95, D4: 100 } } },
    );
    expect(h.nOrganisasi).toBe(500);
    expect(h.nPendidikan).toBe(0);
  });

  it("komponen jauh di atas 100: total tetap tepat 100", () => {
    const h = hitungPenilaian(
      {
        pendidikan: [{ jenjang: "S3" }, { jenjang: "S2" }],
        pelatihan: Array.from({ length: 60 }, (_, i) => ({
          kategori: i % 2 ? "SERTIFIKASI_KOMPETENSI" : "INTERNAL",
          level: "INTERNASIONAL",
        })),
        prestasi: Array.from({ length: 60 }, () => ({ level: "NASIONAL", hasil: "JUARA" })),
        organisasi: Array.from({ length: 60 }, () => ({ peran: "KETUA" })),
      },
      { progja: 100, kuesioner: 100 },
      cfg,
      100,
    );
    expect(h.nPendidikan).toBe(100);
    expect(h.nKompetensi).toBeGreaterThan(100);
    expect(h.total).toBe(100);
  });

  it("batas ambang predikat", () => {
    expect([44.99, 45, 65, 85].map((n) => tingkat(n, cfg.ambang))).toEqual([0, 1, 2, 3]);
  });
});

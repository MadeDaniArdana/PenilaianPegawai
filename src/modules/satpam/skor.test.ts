import { expect, it } from "vitest";
import { hasilFisik, hitungNilaiSatpam, kategoriSkor, poinTes, type Fisik, type MasukanNilai } from "./skor";

const kosong: Fisik = { lari20m: null, illinois: null, wallSit: null, pushUp: null, sitUp: null, bleep: null };
const masukan: MasukanNilai = { ...kosong, sabuk: null, driver: false, adzan: false, kelistrikan: false };

it("norma tiap tes: batas pita sesuai lembar (5 = Sangat Baik ... 1 = Kurang Sekali)", () => {
  // Sprint 20 m (detik, makin kecil makin baik)
  expect([2.9, 3.0, 4.3, 4.4, 4.5, 4.6].map((n) => poinTes("lari20m", n))).toEqual([5, 4, 4, 3, 2, 1]);
  // Illinois Agility (detik)
  expect([15.4, 15.5, 16.7, 18.1, 18.3, 18.4].map((n) => poinTes("illinois", n))).toEqual([5, 4, 4, 3, 2, 1]);
  // Wall Sit (detik, makin besar makin baik)
  expect([121, 120, 100, 80, 60, 59].map((n) => poinTes("wallSit", n))).toEqual([5, 4, 4, 3, 2, 1]);
  // Push Up (kali)
  expect([41, 40, 34, 25, 13, 12].map((n) => poinTes("pushUp", n))).toEqual([5, 4, 4, 3, 2, 1]);
  // Sit Up (kali)
  expect([31, 30, 26, 20, 16, 15].map((n) => poinTes("sitUp", n))).toEqual([5, 4, 4, 3, 2, 1]);
  // Bleep Test
  expect([40.9, 40.8, 36.7, 33.6, 30.2, 30.1].map((n) => poinTes("bleep", n))).toEqual([5, 4, 4, 3, 2, 1]);
  expect(poinTes("sitUp", null)).toBeNull();
});

it("skor tes fisik = (jumlah poin / 3) x 10; semua sangat baik = 100", () => {
  const sempurna = hasilFisik({ lari20m: 2.8, illinois: 15, wallSit: 130, pushUp: 45, sitUp: 35, bleep: 41 });
  expect(sempurna).toMatchObject({ totalPoin: 30, skor: 100, kategori: "Sangat Baik", terisi: 6 });
  // 5 + 4 + 3 + 2 + 1 + 5 = 20 poin -> 66,67
  const campur = hasilFisik({ lari20m: 2.8, illinois: 16, wallSit: 90, pushUp: 20, sitUp: 10, bleep: 41 });
  expect(campur).toMatchObject({ totalPoin: 20, skor: 66.67, kategori: "Cukup" });
  // Tes yang belum diinput dihitung 0 poin.
  expect(hasilFisik({ ...kosong, pushUp: 50 })).toMatchObject({ totalPoin: 5, skor: 16.67, terisi: 1 });
  expect(hasilFisik(kosong)).toMatchObject({ totalPoin: 0, skor: 0, kategori: "Kurang Sekali", terisi: 0 });
});

it("kategori skor penilaian", () => {
  expect([86, 85, 70, 69.99, 60, 59.99, 50, 49.99].map(kategoriSkor)).toEqual([
    "Sangat Baik", "Baik", "Baik", "Cukup", "Cukup", "Kurang", "Kurang", "Kurang Sekali",
  ]);
});

it("total = rata-rata lima komponen; ceklis driver, adzan, kelistrikan = 100", () => {
  const h = hitungNilaiSatpam({
    lari20m: 2.8, illinois: 15, wallSit: 130, pushUp: 45, sitUp: 35, bleep: 41, // fisik 100
    sabuk: "HITAM", driver: true, adzan: true, kelistrikan: false,
  });
  expect(h).toMatchObject({ beladiri: 100, driver: 100, adzan: 100, kelistrikan: 0, total: 80 });
  expect(hitungNilaiSatpam(masukan).total).toBe(0);
  expect(hitungNilaiSatpam({ ...masukan, sabuk: "KUNING" }).beladiri).toBe(60);
});

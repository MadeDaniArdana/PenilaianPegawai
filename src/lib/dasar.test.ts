import { describe, expect, it } from "vitest";
import { catatGagal, hapusGagal, terkunci } from "./batas-login";
import { formatTanggal, hariIni, parseTanggal } from "./tanggal";

describe("tanggal", () => {
  it("membaca dan menulis dd/mm/yyyy", () => {
    expect(formatTanggal(parseTanggal("5/3/2026"))).toBe("05/03/2026");
  });
  it("menolak tanggal mustahil dan format lain", () => {
    for (const t of ["31/02/2026", "2026-03-05", "03/2026", "", "1/1/26"]) expect(parseTanggal(t)).toBeNull();
  });
  it("hari ini mengikuti Asia/Jakarta (UTC+7)", () => {
    expect(formatTanggal(hariIni(new Date("2026-01-01T18:00:00Z")))).toBe("02/01/2026");
  });
});

describe("batas percobaan login", () => {
  it("terkunci setelah 5 gagal, terbuka setelah 15 menit atau berhasil", () => {
    for (let i = 0; i < 4; i++) catatGagal("a", 0);
    expect(terkunci("a", 0)).toBe(false);
    catatGagal("a", 0);
    expect(terkunci("a", 1000)).toBe(true);
    expect(terkunci("a", 15 * 60_000)).toBe(false);
    for (let i = 0; i < 5; i++) catatGagal("b", 0);
    hapusGagal("b");
    expect(terkunci("b", 0)).toBe(false);
  });
});

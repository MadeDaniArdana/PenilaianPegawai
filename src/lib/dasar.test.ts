import { describe, expect, it } from "vitest";
import { catatGagal, hapusGagal, kunciLogin, terkunci } from "./batas-login";
import { formatTanggal, hariIni, masaKerja, parseTanggal } from "./tanggal";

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

describe("masa kerja", () => {
  it("menghitung tahun dan bulan penuh", () => {
    const h = parseTanggal("15/03/2026")!;
    expect(masaKerja(parseTanggal("15/12/2023")!, h)).toBe("2 tahun 3 bulan");
    expect(masaKerja(parseTanggal("16/12/2023")!, h)).toBe("2 tahun 2 bulan");
    expect(masaKerja(parseTanggal("15/03/2025")!, h)).toBe("1 tahun");
    expect(masaKerja(parseTanggal("01/03/2026")!, h)).toBe("0 bulan");
    expect(masaKerja(parseTanggal("01/04/2026")!, h)).toBe("-");
  });
});

describe("batas percobaan login", () => {
  it("kunci per akun: huruf besar, spasi, dan header apa pun tidak membuat kunci baru", () => {
    expect(kunciLogin(" Admin@UTI.ac.id ")).toBe(kunciLogin("admin@uti.ac.id"));
    expect(kunciLogin("NIK1")).not.toBe(kunciLogin("NIK2"));
  });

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

import { expect, it } from "vitest";
import { cariPejabat } from "./pejabat";

const p = (id: string, jabatan: string, unit: string) => ({ id, nama: id, jabatan, unit });
const hasil = (...pegawai: ReturnType<typeof p>[]) => cariPejabat(pegawai).map((s) => s.pejabat?.id ?? null);

it("nama penanda tangan mengikuti jabatan saat ini", () => {
  const staf = p("staf", "Staf Tata Usaha", "Kepegawaian");
  expect(hasil(staf, p("a", "Kepala Kepegawaian", "Kepegawaian"), p("b", "Kepala BAAK", "BAAK"))).toEqual(["a", "b"]);
  // Pejabat berganti: yang lama menjadi staf, yang baru menjadi kepala.
  expect(hasil(p("a", "Staf", "Kepegawaian"), p("c", "Ka. Kepegawaian", "Kepegawaian"), p("d", "Ka. BAAK FTIK", "FTIK"))).toEqual(["c", "d"]);
});

it("tidak menebak bila kosong atau ganda, dan mendahulukan FTIK", () => {
  expect(hasil(p("a", "Kepala Kepegawaian", "Kepegawaian"), p("b", "Ka. Kepegawaian", "Kepegawaian"))).toEqual([null, null]);
  expect(hasil(p("e", "Kepala BAAK FEB", "FEB"), p("f", "Kepala BAAK", "FTIK"))).toEqual([null, "f"]);
});

it("Ka. Tata Usaha FTIK sama dengan Ka. BAAK FTIK, tata usaha fakultas lain tidak", () => {
  const lain = [p("feb", "Ka. Tata Usaha", "FEB"), p("fsip", "Kepala Tata Usaha", "FSIP"), p("s", "Staf Tata Usaha", "FTIK")];
  expect(hasil(...lain)[1]).toBeNull();
  for (const jabatan of ["Ka. Tata Usaha", "Kepala Tatausaha", "Ka. TU, FTIK"]) {
    expect(hasil(...lain, p("t", jabatan, "FTIK"))[1]).toBe("t");
  }
});

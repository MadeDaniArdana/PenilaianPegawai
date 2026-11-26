import { expect, it } from "vitest";
import { cariPejabat } from "./pejabat";

const p = (id: string, jabatan: string, unit: string) => ({ id, nama: id, jabatan, unit });
const hasil = (pegawai: ReturnType<typeof p>[], judul?: Record<string, string>) =>
  cariPejabat(pegawai, judul).map((s) => s.pejabat?.id ?? null);

it("nama penanda tangan mengikuti jabatan saat ini", () => {
  const staf = p("staf", "Staf Tata Usaha", "Kepegawaian");
  expect(hasil([staf, p("a", "Kepala Kepegawaian", "Biro SDM"), p("b", "Kepala BAAK", "FTIK")])).toEqual(["a", "b"]);
  // Pejabat berganti: yang lama menjadi staf, yang baru menjadi kepala.
  expect(hasil([p("a", "Staf", "Kepegawaian"), p("c", "Ka. Kepegawaian", "Kepegawaian"), p("d", "Ka. BAAK", "FTIK")])).toEqual(["c", "d"]);
});

it("tidak menebak bila kosong atau ganda; wakil bukan kepala", () => {
  expect(hasil([p("a", "Kepala Kepegawaian", "SDM"), p("b", "Ka. Kepegawaian", "SDM")])[0]).toBeNull();
  expect(hasil([p("w", "Wakil Kepala Kepegawaian", "SDM")])[0]).toBeNull();
});

it("Ka. Tata Usaha FTIK sama dengan Ka. BAAK FTIK, tata usaha fakultas lain tidak", () => {
  const lain = [p("feb", "Ka. Tata Usaha", "FEB"), p("fsip", "Kepala Tata Usaha", "FSIP"), p("s", "Staf Tata Usaha", "FTIK")];
  expect(hasil(lain)[1]).toBeNull();
  for (const jabatan of ["Ka. Tata Usaha", "Kepala Tatausaha", "Ka. TU, FTIK"]) {
    expect(hasil([...lain, p("t", jabatan, "FTIK")])[1]).toBe("t");
  }
});

it("judul yang diubah mencari nama menurut judul baru", () => {
  const orang = [p("k", "Kepala Kepegawaian", "SDM"), p("wr", "Wakil Rektor II", "Pimpinan"), p("r", "Rektor", "Pimpinan")];
  expect(hasil(orang, { kepegawaian: "Wakil Rektor II" })[0]).toBe("wr");
  expect(hasil(orang, { kepegawaian: "Rektor" })[0]).toBe("r");
});

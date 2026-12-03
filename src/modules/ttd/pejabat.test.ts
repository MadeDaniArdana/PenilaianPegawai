import { expect, it } from "vitest";
import { cariPejabat, SLOT } from "./pejabat";

const p = (id: string, jabatan: string, unit: string) => ({ id, nama: id, jabatan, unit });
/** Id pegawai yang menjadi penanda untuk slot `kunci`, atau null. */
const oleh = (kunci: string, pegawai: ReturnType<typeof p>[], judul?: Record<string, string>) =>
  cariPejabat(pegawai, judul).find((s) => s.kunci === kunci)?.pejabat?.id ?? null;

it("susunan slot sesuai contoh layout: tiga kiri (Mengetahui), tiga kanan (Dibuat Oleh)", () => {
  expect(SLOT.map((s) => s.salam)).toEqual(["Mengetahui,", "", "", "Dibuat Oleh,", "", ""]);
  expect(SLOT.map((s) => s.jabatan)).toEqual([
    "Wakil Rektor Bidang Kerjasama dan Umum", "Wakil Rektor", "Ketua Yayasan", "Ka. Kepegawaian", "Rektor", "Pembina Yayasan",
  ]);
});

it("nama bawaan sesuai contoh layout", () => {
  expect(SLOT.map((s) => s.bawaan)).toEqual([
    "Dr. Sampurna Dadi Riskiono, S.Kom., M.Eng.", "Dr. H. Mahathir Muhammad, S.E., M.M.", "Dewi Sukmasari, S.E., M.S.A., CA., Ak.",
    "Muhammad Surono, S.Kom.", "Dr. H. M. Nasrullah Yusuf, S.E., M.B.A.", "Hj. Hernaini, SS., M.Pd",
  ]);
});

it("nama penanda tangan mengikuti jabatan saat ini", () => {
  const staf = p("staf", "Staf Tata Usaha", "Kepegawaian");
  expect(oleh("kepegawaian", [staf, p("a", "Kepala Kepegawaian", "Biro SDM")])).toBe("a");
  // Pejabat berganti: yang lama menjadi staf, yang baru menjadi kepala.
  expect(oleh("kepegawaian", [p("a", "Staf", "Kepegawaian"), p("c", "Ka. Kepegawaian", "Kepegawaian")])).toBe("c");
});

it("tidak menebak bila kosong atau ganda; wakil bukan kepala", () => {
  expect(oleh("kepegawaian", [p("a", "Kepala Kepegawaian", "SDM"), p("b", "Ka. Kepegawaian", "SDM")])).toBeNull();
  expect(oleh("kepegawaian", [p("w", "Wakil Kepala Kepegawaian", "SDM")])).toBeNull();
});

it("Ka. Tata Usaha FTIK sama dengan Ka. BAAK FTIK, tata usaha fakultas lain tidak", () => {
  const lain = [p("feb", "Ka. Tata Usaha", "FEB"), p("fsip", "Kepala Tata Usaha", "FSIP"), p("s", "Staf Tata Usaha", "FTIK")];
  const judul = { kepegawaian: "Ka. BAAK FTIK" };
  expect(oleh("kepegawaian", lain, judul)).toBeNull();
  for (const jabatan of ["Ka. Tata Usaha", "Kepala Tatausaha", "Ka. TU, FTIK"]) {
    expect(oleh("kepegawaian", [...lain, p("t", jabatan, "FTIK")], judul)).toBe("t");
  }
});

it("judul yang diubah mencari nama menurut judul baru; nama manual didahulukan", () => {
  const orang = [p("k", "Kepala Kepegawaian", "SDM"), p("wr", "Wakil Rektor II", "Pimpinan"), p("r", "Rektor", "Pimpinan")];
  expect(oleh("kepegawaian", orang, { kepegawaian: "Wakil Rektor II" })).toBe("wr");
  expect(oleh("rektor", orang)).toBe("r");
  expect(cariPejabat(orang, {}, { rektor: "Dr. Contoh" }).find((s) => s.kunci === "rektor")?.namaManual).toBe("Dr. Contoh");
});

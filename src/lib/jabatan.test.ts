import { expect, it } from "vitest";
import { jabatanLengkap } from "./jabatan";

it("menggabungkan jabatan dan unit tanpa mengulang unit", () => {
  expect(jabatanLengkap("Staf Tata Usaha", "FEB")).toBe("Staf Tata Usaha FEB");
  expect(jabatanLengkap("Ka. Tata Usaha, FTIK", "FTIK")).toBe("Ka. Tata Usaha, FTIK");
  expect(jabatanLengkap("Kepala Humas & Marketing", "Humas dan Marketing")).toBe("Kepala Humas & Marketing");
  // Kecocokan per kata utuh, bukan potongan kata.
  expect(jabatanLengkap("Wakil Rektor IV", "Wakil Rektor I")).toBe("Wakil Rektor IV Wakil Rektor I");
});

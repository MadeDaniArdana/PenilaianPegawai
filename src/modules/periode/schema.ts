import { z } from "zod";
import { tanggal } from "@/lib/zod";

export const LABEL_SEMESTER = { GANJIL: "Ganjil", GENAP: "Genap", GANJIL_GENAP: "Ganjil/Genap" } as const;
/** Yang boleh dipilih di form; Ganjil/Genap dibuat otomatis. */
export const SEMESTER_FORM = { GANJIL: "Ganjil", GENAP: "Genap" } as const;

export const periodeSchema = z
  .object({
    tahunAkademik: z
      .string()
      .trim()
      .refine((v) => {
        const m = /^(\d{4})\/(\d{4})$/.exec(v);
        return !!m && Number(m[2]) === Number(m[1]) + 1;
      }, "Tahun akademik ditulis seperti 2026/2027."),
    semester: z.enum(["GANJIL", "GENAP"], "Semester wajib dipilih."),
    mulai: tanggal("Tanggal mulai"),
    selesai: tanggal("Tanggal selesai"),
  })
  .refine((v) => v.selesai >= v.mulai, { path: ["selesai"], message: "Tanggal selesai tidak boleh sebelum tanggal mulai." })
  .superRefine((v, ctx) => {
    const tahun = v.tahunAkademik.split("/").map(Number);
    for (const nama of ["mulai", "selesai"] as const) {
      if (!tahun.includes(v[nama].getUTCFullYear())) {
        ctx.addIssue({ code: "custom", path: [nama], message: `Tanggal harus di tahun ${tahun.join(" atau ")}.` });
      }
    }
  });

export type PeriodeInput = z.input<typeof periodeSchema>;
export type PeriodeData = z.output<typeof periodeSchema>;

import { z } from "zod";
import { teks } from "@/lib/zod";

export const LABEL_JENIS = {
  FAKULTAS: "Fakultas",
  BIRO_BAGIAN: "Biro/Bagian",
  LEMBAGA: "Lembaga",
  UPT_PUSAT: "UPT/Pusat",
  PIMPINAN: "Pimpinan",
} as const;

export const JENIS = Object.keys(LABEL_JENIS) as (keyof typeof LABEL_JENIS)[];

export const unitKerjaSchema = z.object({
  nama: teks("Nama unit", 100),
  jenis: z.enum(JENIS, "Jenis unit wajib dipilih."),
});

export type UnitKerjaInput = z.input<typeof unitKerjaSchema>;

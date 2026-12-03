import { z } from "zod";
import { teks } from "@/lib/zod";

export const TIM = ["TIM_A", "TIM_B", "TIM_C", "TIM_D"] as const;

export const unitSatpamSchema = z.object({
  nama: teks("Nama unit", 100),
  tim: z.enum(TIM, "Jenis (tim) wajib dipilih."),
});
export type UnitSatpamInput = z.input<typeof unitSatpamSchema>;

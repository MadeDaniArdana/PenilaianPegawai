import { Badge } from "@/components/ui/badge";
import { LABEL_STATUS } from "@/modules/pegawai/schema";

// Selalu teks + warna, tidak hanya warna.
const WARNA = {
  AKTIF: "bg-green-100 text-green-900",
  NONAKTIF: "bg-gray-200 text-gray-900",
  RESIGN: "bg-pink-100 text-pink-900",
};

export function StatusPegawaiBadge({ status }: { status: keyof typeof WARNA }) {
  return <Badge className={WARNA[status]}>{LABEL_STATUS[status]}</Badge>;
}

import type { StatusValidasi } from "@/generated/prisma/enums";
import { StatusValidasiBadge } from "./rekam/detail";

/** Status validasi + alasan penolakan (bila ditolak). */
export function LencanaStatus({ status, catatan }: { status: StatusValidasi; catatan?: string | null }) {
  return (
    <div className="max-w-56 whitespace-normal">
      <StatusValidasiBadge status={status} />
      {status === "DITOLAK" && catatan && <p className="mt-1 text-xs text-red-900">{catatan}</p>}
    </div>
  );
}

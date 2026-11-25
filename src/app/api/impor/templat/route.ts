import { requireRole } from "@/lib/rbac";
import { buatTemplat } from "@/modules/pegawai/impor";

export async function GET() {
  await requireRole("KEPEGAWAIAN");
  return new Response(new Uint8Array(await buatTemplat()), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": 'attachment; filename="templat-impor-pegawai.xlsx"',
      "Cache-Control": "no-store",
    },
  });
}

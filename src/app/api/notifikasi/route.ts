// Dipolling tiap 30 detik oleh lonceng di header.
import { requireRole } from "@/lib/rbac";
import { notifikasiSaya } from "@/modules/notifikasi/queries";

export async function GET() {
  const sesi = await requireRole("KEPEGAWAIAN", "PEGAWAI", "SATPAM");
  return Response.json(await notifikasiSaya(sesi.userId), { headers: { "Cache-Control": "no-store" } });
}

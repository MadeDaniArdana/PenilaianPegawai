// Satu-satunya jalan mengunduh bukti: pemilik item (pegawai atau satpam) atau Kepegawaian.
import { notFound } from "next/navigation";
import { z } from "zod";
import { BISA_DIPRATINJAU } from "@/lib/batas-berkas";
import { db } from "@/lib/db";
import { requireRole } from "@/lib/rbac";
import { bacaBerkas } from "@/lib/storage";
import { berkasMilikSatpam } from "@/modules/satpam/queries";
import { berkasMilik } from "@/modules/validasi/queries";

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const sesi = await requireRole("KEPEGAWAIAN", "PEGAWAI", "SATPAM");
  const id = z.uuid().safeParse((await params).id);
  if (!id.success) notFound();
  if (sesi.peran === "PEGAWAI" && !(sesi.pegawaiId && (await berkasMilik(id.data, sesi.pegawaiId)))) notFound();
  if (sesi.peran === "SATPAM" && !(sesi.satpamId && (await berkasMilikSatpam(id.data, sesi.satpamId)))) notFound();
  const berkas = await db.berkas.findUnique({ where: { id: id.data } });
  if (!berkas) notFound();

  const inline = new URL(req.url).searchParams.has("lihat") && BISA_DIPRATINJAU.includes(berkas.mime);
  const nama = encodeURIComponent(berkas.namaAsli).replace(/['()*]/g, (c) => `%${c.charCodeAt(0).toString(16)}`);

  return new Response(new Uint8Array(await bacaBerkas(berkas.path)), {
    headers: {
      "Content-Type": berkas.mime,
      "Content-Disposition": `${inline ? "inline" : "attachment"}; filename*=UTF-8''${nama}`,
      "Cache-Control": "private, no-store",
    },
  });
}

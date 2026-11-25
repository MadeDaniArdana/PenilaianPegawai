import { notFound } from "next/navigation";
import { buatExcel } from "@/lib/export/excel";
import { buatPdf } from "@/lib/export/pdf/kop";
import { requireRole } from "@/lib/rbac";
import { JENIS_LAPORAN, susunLaporan, type JenisLaporan } from "@/modules/laporan/service";

export async function GET(req: Request, { params }: { params: Promise<{ jenis: string }> }) {
  const sesi = await requireRole("KEPEGAWAIAN", "PEGAWAI");
  const { jenis } = await params;
  const query = Object.fromEntries(new URL(req.url).searchParams);
  const pdf = query.format === "pdf";
  if (!JENIS_LAPORAN.includes(jenis as JenisLaporan) || (!pdf && query.format !== "xlsx")) notFound();
  // Pegawai hanya boleh mengekspor pelatihan miliknya sendiri.
  if (sesi.peran === "PEGAWAI" && (jenis !== "pelatihan" || !sesi.pegawaiId)) notFound();

  const laporan = await susunLaporan(
    jenis as JenisLaporan,
    query,
    sesi.peran === "PEGAWAI" ? sesi.pegawaiId! : undefined,
  );
  const isi = pdf ? await buatPdf(laporan) : await buatExcel(laporan);

  return new Response(new Uint8Array(isi), {
    headers: {
      "Content-Type": pdf ? "application/pdf" : "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="data-${jenis}.${pdf ? "pdf" : "xlsx"}"`,
      "Cache-Control": "private, no-store",
    },
  });
}

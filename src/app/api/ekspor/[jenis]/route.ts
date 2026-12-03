import { notFound } from "next/navigation";
import { buatExcel } from "@/lib/export/excel";
import { buatPdf } from "@/lib/export/pdf/kop";
import { requireRole } from "@/lib/rbac";
import { JENIS_LAPORAN, susunLaporan, type JenisLaporan } from "@/modules/laporan/service";

/** Nama berkas = nama menu tempat tombol ekspor berada (pegawai melihat Pelatihan sebagai "Pelatihan dan Sertifikasi"). */
const NAMA_MENU: Record<JenisLaporan, string> = {
  pegawai: "Data Pegawai",
  pelatihan: "Data Pelatihan",
  pendidikan: "Pendidikan",
  prestasi: "Prestasi",
  organisasi: "Organisasi",
  kinerja: "Kinerja",
  penilaian: "Evaluasi",
  kompetensi: "Nilai Kompetensi",
  rekap: "Rekap Nilai",
  "rekam-jejak": "Rekam Jejak Pegawai",
  satpam: "Data Satpam",
  "satpam-pendidikan": "Pendidikan Satpam",
  "satpam-rekam-jejak": "Rekam Jejak Satpam",
  "satpam-kinerja": "Kinerja Satpam",
  "satpam-kedisiplinan": "Kedisiplinan Satpam",
  "satpam-kompetensi": "Nilai Kompetensi Satpam",
  "satpam-rekap": "Rekap Nilai Satpam",
  "satpam-penilaian": "Evaluasi Satpam",
};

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
  const menu = sesi.peran === "PEGAWAI" ? "Pelatihan dan Sertifikasi" : NAMA_MENU[jenis as JenisLaporan];
  const nama = `${menu}.${pdf ? "pdf" : "xlsx"}`;

  return new Response(new Uint8Array(isi), {
    headers: {
      "Content-Type": pdf ? "application/pdf" : "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      // filename* (RFC 5987) untuk nama berspasi; filename biasa sebagai cadangan peramban lama.
      "Content-Disposition": `attachment; filename="${nama}"; filename*=UTF-8''${encodeURIComponent(nama)}`,
      "Cache-Control": "private, no-store",
    },
  });
}

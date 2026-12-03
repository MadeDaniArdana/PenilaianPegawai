import { HalamanRekap } from "@/components/halaman-rekap";
import { requireRole } from "@/lib/rbac";
import { formatTanggal, hariIni } from "@/lib/tanggal";
import { nilaiPeriode, pilihPeriode } from "@/modules/penilaian/queries";
import { TombolPenilaian } from "./tombol";

/** Sama dengan Rekap Nilai, plus kolom Kategori dan tombol Tutup Periode. Tanpa pilihan di URL, periode aktif dipakai. */
export default async function Evaluasi({ searchParams }: { searchParams: Promise<{ periode?: string; unit?: string }> }) {
  await requireRole("KEPEGAWAIAN");
  const params = await searchParams;
  const { periode, nama } = await pilihPeriode(params.periode, true);
  if (!periode) return <p>Belum ada periode. Buat di menu Periode.</p>;
  // `periode=` kosong = Semua periode; tanpa parameter sama sekali = periode aktif.
  const pilihan = params.periode === undefined ? { ...params, periode: periode.id } : params;
  const bisaDitutup = pilihan.periode === periode.id && periode.semester !== "GANJIL_GENAP" && !periode.ditutup;
  const jumlah = bisaDitutup ? (await nilaiPeriode(periode)).length : 0;

  return (
    <HalamanRekap
      judul="Evaluasi"
      action="/penilaian"
      jenis="penilaian"
      params={pilihan}
      kategori
      aksi={
        bisaDitutup && (
          <TombolPenilaian periodeId={periode.id} nama={nama.replace(" (aktif)", "")} jumlah={jumlah} aktif={periode.aktif}
            belumBerakhir={periode.selesai > hariIni() ? formatTanggal(periode.selesai) : undefined}
          />
        )
      }
    />
  );
}

import { PilihPeriode } from "@/components/pilih-periode";
import { requireSatpam } from "@/lib/rbac";
import { angka, LABEL_PREDIKAT } from "@/modules/penilaian/label";
import { pilihPeriode } from "@/modules/penilaian/queries";
import { nilaiSatpamPeriode } from "@/modules/satpam/queries";

export default async function NilaiSatpamSaya({ searchParams }: { searchParams: Promise<{ periode?: string }> }) {
  const sesi = await requireSatpam();
  const { periode, nama, pilihan } = await pilihPeriode((await searchParams).periode);
  if (!periode) return <p>Belum ada periode penilaian.</p>;
  // satpamId dari sesi; parameter URL hanya memilih periode.
  const [n] = await nilaiSatpamPeriode(periode.id, sesi.satpamId);

  return (
    <>
      <h1 className="mb-3 text-2xl font-semibold tracking-tight">Nilai Saya - {nama}</h1>
      <PilihPeriode action="/satpam-saya/nilai" pilihan={pilihan} nilai={periode.id} />
      {!n?.adaKinerja ? (
        <p>Belum ada nilai Anda pada periode ini.</p>
      ) : (
        <div className="grid max-w-3xl gap-4">
          <div className="grid gap-3 sm:grid-cols-4">
            {[
              ["Pendidikan", n.pendidikan, n.bobot.pendidikan, n.pendidikanBobot],
              ["Kompetensi", n.kompetensi, n.bobot.kompetensi, n.kompetensiBobot],
              ["Kinerja", n.kinerja, n.bobot.kinerja, n.kinerjaBobot],
              ["Kedisiplinan", n.kedisiplinan, n.bobot.kedisiplinan, n.kedisiplinanBobot],
            ].map(([judul, isi, b, berbobot]) => (
              <div key={judul} className="kartu border-t-4 border-t-primary p-4 text-center">
                <div className="text-muted-foreground">{judul}</div>
                <div className="text-2xl font-semibold">{angka(Number(isi))}</div>
                <div className="text-xs">Bobot {b}% = {angka(Number(berbobot))}</div>
              </div>
            ))}
          </div>
          <p className="kartu p-4">
            Total nilai <strong>{angka(n.total)}</strong>, predikat <strong>{LABEL_PREDIKAT[n.predikat]}</strong>. Kompetensi = rata-rata berbobot Tes Fisik ({angka(n.fisik.skor)}), Bela Diri ({angka(n.beladiri)}), Driver ({angka(n.driver)}), Azan ({angka(n.adzan)}), dan Kelistrikan ({angka(n.kelistrikan)}).
          </p>
        </div>
      )}
    </>
  );
}

import { PilihPeriode } from "@/components/pilih-periode";
import { requirePegawai } from "@/lib/rbac";
import { angka, LABEL_KINERJA, LABEL_POTENSI, LABEL_PREDIKAT } from "@/modules/penilaian/label";
import { nilaiPeriode, pilihPeriode } from "@/modules/penilaian/queries";
import { hitungRekapPeriode, rekapNilai, rerataSemester } from "@/modules/penilaian/rekap";
import { ringkasanRekam } from "@/modules/validasi/queries";

export default async function NilaiSaya({ searchParams }: { searchParams: Promise<{ periode?: string }> }) {
  const sesi = await requirePegawai();
  const { periode, nama, pilihan } = await pilihPeriode((await searchParams).periode, true);
  if (!periode) return <p>Belum ada periode penilaian.</p>;

  // pegawaiId dari sesi; parameter URL hanya memilih periode.
  if (periode.semester === "GANJIL_GENAP") return <NilaiTahunan periode={periode} nama={nama} pilihan={pilihan} pegawaiId={sesi.pegawaiId} />;
  const rows = await nilaiPeriode(periode, sesi.pegawaiId);
  const [evaluasi] = rows;
  const rekap = evaluasi ? await hitungRekapPeriode(periode, rows) : null;
  const menunggu = evaluasi
    ? (await ringkasanRekam(sesi.pegawaiId)).flatMap((r) => r.rows).filter((b) => b.status === "MENUNGGU").length
    : 0;

  return (
    <>
      <h1 className="mb-3 text-2xl font-semibold tracking-tight">Nilai Saya - {nama}</h1>
      <PilihPeriode action="/nilai-saya" pilihan={pilihan} nilai={periode.id} />
      {!rekap ? (
        <p>Tidak ada nilai Anda pada periode ini.</p>
      ) : (
        <div className="grid max-w-3xl gap-4">
          <div className="grid gap-3 sm:grid-cols-4">
            {[
              ["Pendidikan", angka(rekap.nilai[0].pendidikan), rekap.bobot.pendidikan, angka(rekap.nilai[0].pendidikanBobot)],
              ["Kompetensi", angka(rekap.nilai[0].kompetensi), rekap.bobot.kompetensi, angka(rekap.nilai[0].kompetensiBobot)],
              ["Kinerja", evaluasi.adaKinerja ? angka(rekap.nilai[0].kinerja) : "Belum diinput", rekap.bobot.kinerja, evaluasi.adaKinerja ? angka(rekap.nilai[0].kinerjaBobot) : null],
              ["Kedisiplinan", angka(rekap.nilai[0].kedisiplinan), rekap.bobot.kedisiplinan ?? 0, angka(rekap.nilai[0].kedisiplinanBobot)],
            ].map(([judul, isi, b, berbobot]) => (
              <div key={judul} className="kartu border-t-4 border-t-primary p-4 text-center">
                <div className="text-muted-foreground">{judul}</div>
                <div className="text-2xl font-semibold">{isi}</div>
                {berbobot !== null && <div className="text-xs">Bobot {b}% = {berbobot}</div>}
              </div>
            ))}
          </div>
          {evaluasi.adaKinerja ? (
            <p className="kartu p-4 text-base">
              <strong>Total {angka(rekap.nilai[0].total)}</strong> · Predikat: {LABEL_PREDIKAT[rekap.nilai[0].predikat]} · Potensi{" "}
              {LABEL_POTENSI[evaluasi.tingkatPotensi]} / Kinerja {LABEL_KINERJA[evaluasi.tingkatKinerja]}
            </p>
          ) : (
            <p className="kartu p-4">Total dan predikat muncul setelah nilai kinerja diinput Kepegawaian.</p>
          )}
          <div>
            <h2 className="font-semibold">Rincian kompetensi</h2>
            <p>
              {rekap.matriks.kelompok.map((k) => `${k.nama} (${k.persen}%) ${angka(k.total[0])}`).join(" · ")}
            </p>
            <p>
              Nilai Tenaga Kependidikan {angka(rekap.matriks.akhir[0])} × {rekap.matriks.persenAkhir}% ={" "}
              <strong>{angka(rekap.nilai[0].kompetensi)}</strong>
            </p>
          </div>
          <p className="text-muted-foreground">
            {periode.ditutup ? "Periode sudah ditutup; nilai ini final." : "Nilai sementara."} Hanya data berstatus Diverifikasi
            yang dihitung.{menunggu > 0 && ` ${menunggu} item menunggu validasi.`}
          </p>
        </div>
      )}
    </>
  );
}

/** Setahun penuh: rata-rata nilai semester Ganjil dan Genap. */
async function NilaiTahunan({
  periode,
  nama,
  pilihan,
  pegawaiId,
}: {
  periode: { id: string };
  nama: string;
  pilihan: { id: string; label: string }[];
  pegawaiId: string;
}) {
  const { baris, bobot } = await rekapNilai({ periodeId: periode.id, pegawaiId });
  const r = baris.length ? { ...(await rerataSemester(baris)), tahunAkademik: baris[0].tahunAkademik } : null;
  return (
    <>
      <h1 className="mb-3 text-2xl font-semibold tracking-tight">Nilai Saya - {nama}</h1>
      <PilihPeriode action="/nilai-saya" pilihan={pilihan} nilai={periode.id} />
      {!r ? (
        <p>Belum ada nilai Anda pada Ganjil dan Genap tahun ini.</p>
      ) : (
        <div className="grid max-w-3xl gap-4">
          <div className="grid gap-3 sm:grid-cols-4">
            {[
              ["Pendidikan", r.pendidikan, bobot.pendidikan, r.pendidikanBobot],
              ["Kompetensi", r.kompetensi, bobot.kompetensi, r.kompetensiBobot],
              ["Kinerja", r.kinerja, bobot.kinerja, r.kinerjaBobot],
              ["Kedisiplinan", r.kedisiplinan, bobot.kedisiplinan ?? 0, r.kedisiplinanBobot],
            ].map(([judul, isi, b, berbobot]) => (
              <div key={judul} className="kartu border-t-4 border-t-primary p-4 text-center">
                <div className="text-muted-foreground">{judul}</div>
                <div className="text-2xl font-semibold">{angka(Number(isi))}</div>
                <div className="text-xs">Bobot {b}% = {angka(Number(berbobot))}</div>
              </div>
            ))}
          </div>
          <p className="kartu p-4 text-base">
            <strong>Total {angka(r.total)}</strong> · Predikat: {LABEL_PREDIKAT[r.predikat]}
          </p>
          <p className="text-muted-foreground">Rata-rata nilai semester Ganjil dan Genap tahun akademik {r.tahunAkademik}.</p>
        </div>
      )}
    </>
  );
}

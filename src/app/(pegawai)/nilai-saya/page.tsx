import { PilihPeriode } from "@/components/pilih-periode";
import { requirePegawai } from "@/lib/rbac";
import { muatKonfigurasi } from "@/modules/penilaian/hitung";
import { angka, LABEL_KINERJA, LABEL_POTENSI, LABEL_PREDIKAT } from "@/modules/penilaian/label";
import { nilaiPeriode, pilihPeriode } from "@/modules/penilaian/queries";
import { db } from "@/lib/db";
import { ringkasanRekam } from "@/modules/validasi/queries";

export default async function NilaiSaya({ searchParams }: { searchParams: Promise<{ periode?: string }> }) {
  const sesi = await requirePegawai();
  const { periode, nama, pilihan } = await pilihPeriode((await searchParams).periode);
  if (!periode) return <p>Belum ada periode penilaian.</p>;

  // pegawaiId dari sesi; parameter URL hanya memilih periode.
  const [nilai] = await nilaiPeriode(periode, sesi.pegawaiId);
  const menunggu = (await ringkasanRekam(sesi.pegawaiId)).flatMap((r) => r.rows).filter((b) => b.status === "MENUNGGU").length;
  const snapshot = periode.ditutup
    ? await db.hasilPenilaian.findFirst({
        where: { periodeId: periode.id, pegawaiId: sesi.pegawaiId },
        select: { konfigurasiSnapshot: true },
      })
    : null;
  const bobot = (
    (snapshot?.konfigurasiSnapshot as { bobot: Awaited<ReturnType<typeof muatKonfigurasi>>["bobot"] } | undefined) ??
    (await muatKonfigurasi(db))
  ).bobot;

  return (
    <>
      <h1 className="mb-3 text-2xl font-semibold tracking-tight">Nilai Saya - {nama}</h1>
      <PilihPeriode action="/nilai-saya" pilihan={pilihan} nilai={periode.id} />
      {!nilai ? (
        <p>Tidak ada nilai Anda pada periode ini.</p>
      ) : (
        <div className="grid max-w-3xl gap-4">
          <div className="grid gap-3 sm:grid-cols-3">
            {[
              ["Pendidikan", angka(nilai.nilaiPendidikan), bobot.pendidikan],
              ["Kompetensi", angka(nilai.nilaiKompetensi), bobot.kompetensi],
              ["Kinerja", nilai.adaKinerja ? angka(nilai.nilaiKinerja) : "Belum diinput", bobot.kinerja],
            ].map(([judul, isi, b]) => (
              <div key={judul} className="kartu border-t-4 border-t-primary p-4 text-center">
                <div className="text-muted-foreground">{judul}</div>
                <div className="text-2xl font-semibold">{isi}</div>
                <div className="text-xs">bobot {b}%</div>
              </div>
            ))}
          </div>
          {nilai.adaKinerja ? (
            <p className="kartu p-4 text-base">
              <strong>Total {angka(nilai.total)}</strong> · Predikat: {LABEL_PREDIKAT[nilai.predikat]} · Potensi{" "}
              {LABEL_POTENSI[nilai.tingkatPotensi]} / Kinerja {LABEL_KINERJA[nilai.tingkatKinerja]}
            </p>
          ) : (
            <p className="kartu p-4">Total dan predikat muncul setelah nilai kinerja diinput Kepegawaian.</p>
          )}
          <div>
            <h2 className="font-semibold">Rincian kompetensi</h2>
            <p>
              Poin: Pelatihan {angka(nilai.nilaiPelatihan)} | Sertifikasi {angka(nilai.nilaiSertifikasi)} | Prestasi{" "}
              {angka(nilai.nilaiPrestasi)} | Organisasi {angka(nilai.nilaiOrganisasi)}
            </p>
          </div>
          <p className="text-muted-foreground">
            {periode.ditutup ? "Periode sudah ditutup; nilai ini final." : "Nilai sementara."} Hanya data berstatus Diterima
            yang dihitung.{menunggu > 0 && ` ${menunggu} item menunggu validasi.`}
          </p>
        </div>
      )}
    </>
  );
}

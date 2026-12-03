import Link from "next/link";
import { requireSatpam } from "@/lib/rbac";
import { angka, LABEL_PREDIKAT } from "@/modules/penilaian/label";
import { pilihPeriode } from "@/modules/penilaian/queries";
import { kompetensiSaya, nilaiSatpamPeriode, pendidikanSaya, profilSatpam } from "@/modules/satpam/queries";
import { LABEL_JABATAN, LABEL_TIM } from "@/modules/satpam/skor";

export default async function BerandaSatpamSaya() {
  const sesi = await requireSatpam();
  const { periode } = await pilihPeriode(undefined);
  const [profil, pendidikan, kompetensi, nilai] = await Promise.all([
    profilSatpam(sesi.satpamId),
    pendidikanSaya(sesi.satpamId),
    kompetensiSaya(sesi.satpamId),
    periode ? nilaiSatpamPeriode(periode.id, sesi.satpamId) : [],
  ]);
  const semua = [...pendidikan, ...kompetensi];
  const hitung = (s: string) => semua.filter((b) => b.status === s).length;
  const [n] = nilai;

  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">Beranda</h1>
      <p className="mb-5 text-muted-foreground">
        Selamat datang, {sesi.nama}
        {profil ? ` - ${LABEL_JABATAN[profil.jabatan]}, ${LABEL_TIM[profil.tim]}` : ""}.
      </p>
      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          ["Menunggu validasi", hitung("MENUNGGU")],
          ["Diverifikasi", hitung("DITERIMA")],
          ["Ditolak (perlu diperbaiki)", hitung("DITOLAK")],
          ["Total nilai periode aktif", n?.adaKinerja ? `${angka(n.total)} (${LABEL_PREDIKAT[n.predikat]})` : "Belum ada"],
        ].map(([judul, isi]) => (
          <div key={judul} className="kartu p-5">
            <div className="text-muted-foreground">{judul}</div>
            <div className="text-2xl font-semibold">{isi}</div>
          </div>
        ))}
      </div>
      <p className="text-muted-foreground">
        Isi data di{" "}
        <Link className="underline" href="/satpam-saya/pendidikan">
          Pendidikan
        </Link>{" "}
        dan{" "}
        <Link className="underline" href="/satpam-saya/kompetensi">
          Kompetensi
        </Link>
        ; Kepegawaian akan memvalidasinya.
      </p>
    </>
  );
}

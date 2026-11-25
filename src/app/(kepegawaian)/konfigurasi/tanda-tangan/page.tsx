/* eslint-disable @next/next/no-img-element -- data URI dari berkas privat, bukan aset publik */
import Link from "next/link";
import { requireRole } from "@/lib/rbac";
import { bacaTtd, slotPejabat } from "@/modules/ttd/service";
import { FormulirTtd } from "./formulir";

export default async function TandaTangan() {
  await requireRole("KEPEGAWAIAN");
  const slot = await Promise.all(
    (await slotPejabat()).map(async (s) => ({ ...s, gambar: s.pejabat ? await bacaTtd(s.pejabat.id) : null })),
  );

  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">Tanda Tangan</h1>
      <p className="mb-4 max-w-3xl text-muted-foreground">
        Dipakai pada semua ekspor PDF dan Excel. Nama diambil otomatis dari kolom Jabatan di{" "}
        <Link href="/pegawai" className="text-primary underline">
          Data Pegawai
        </Link>
        . Unggah gambar hanya dengan persetujuan pemiliknya: berkas ekspor akan tampak sudah ditandatangani.
      </p>
      <div className="grid max-w-3xl gap-4 sm:grid-cols-2">
        {slot.map((s) => (
          <section key={s.kunci} className="kartu grid content-start gap-3 p-5">
            <div>
              <p className="text-muted-foreground">{s.salam}</p>
              <h2 className="font-semibold">{s.jabatan}</h2>
            </div>
            {s.pejabat ? (
              <>
                {s.gambar ? (
                  <img
                    src={`data:image/${s.gambar.ext === "jpg" ? "jpeg" : "png"};base64,${s.gambar.isi.toString("base64")}`}
                    alt={`Tanda tangan ${s.pejabat.nama}`}
                    className="h-20 rounded-lg border bg-white object-contain p-1"
                  />
                ) : (
                  <p className="grid h-20 place-items-center rounded-lg border border-dashed text-muted-foreground">
                    Belum ada gambar, ruang tanda tangan dikosongkan
                  </p>
                )}
                <p className="font-medium">{s.pejabat.nama}</p>
                <FormulirTtd pegawaiId={s.pejabat.id} nama={s.pejabat.nama} ada={!!s.gambar} />
              </>
            ) : (
              <p role="status" className="rounded-lg bg-yellow-50 p-3 text-yellow-900">
                {s.calon.length
                  ? `Ada ${s.calon.length} pegawai yang cocok (${s.calon.map((c) => c.nama).join(", ")}). Pastikan hanya satu.`
                  : `Belum ada pegawai aktif dengan jabatan kepala yang memuat "${s.memuat}". Isi jabatannya, misalnya "${s.jabatan.replace("Ka.", "Kepala")}".`}{" "}
                Di ekspor, nama dikosongkan.
              </p>
            )}
          </section>
        ))}
      </div>
    </>
  );
}

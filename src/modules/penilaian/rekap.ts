// Rekap nilai seperti lembar "REKAP_NILAI": satu baris per pegawai per periode, nilai dan nilai x bobot.
import { db } from "@/lib/db";
import { LABEL_SEMESTER } from "@/modules/periode/schema";
import { muatKonfigurasi } from "./hitung";
import { nilaiPeriode } from "./queries";

type Bobot = { pendidikan: number; kompetensi: number; kinerja: number };

const dua = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

/** Periode lama lebih dulu. Hanya pegawai yang sudah punya nilai kinerja, karena tanpa itu tidak ada total. */
export async function rekapNilai(filter: { periodeId?: string; unitId?: string }) {
  const periode = await db.periode.findMany({ where: { id: filter.periodeId }, orderBy: { mulai: "asc" } });
  const sekarang: Bobot = (await muatKonfigurasi(db)).bobot;

  // ponytail: periode terbuka dihitung saat dibaca; cukup untuk puluhan pegawai dan belasan periode.
  const baris = [];
  for (const p of periode) {
    const rows = (await nilaiPeriode(p)).filter(
      (r) => r.adaKinerja && (!filter.unitId || r.unitKerjaId === filter.unitId),
    );
    if (!rows.length) continue;
    // Periode tertutup memakai bobot saat ditutup.
    const snapshot = p.ditutup
      ? await db.hasilPenilaian.findFirst({ where: { periodeId: p.id }, select: { konfigurasiSnapshot: true } })
      : null;
    const bobot = (snapshot?.konfigurasiSnapshot as { bobot: Bobot } | undefined)?.bobot ?? sekarang;
    for (const r of rows) {
      baris.push({
        kunci: `${p.id}-${r.pegawaiId}`,
        periodeId: p.id,
        tahunAkademik: p.tahunAkademik,
        semester: LABEL_SEMESTER[p.semester],
        nama: r.nama,
        jabatan: r.jabatan,
        unitKerja: r.unitKerja,
        pendidikan: r.nilaiPendidikan,
        pendidikanBobot: dua((r.nilaiPendidikan * bobot.pendidikan) / 100),
        kompetensi: r.nilaiKompetensi,
        kompetensiBobot: dua((r.nilaiKompetensi * bobot.kompetensi) / 100),
        kinerja: r.nilaiKinerja,
        kinerjaBobot: dua((r.nilaiKinerja * bobot.kinerja) / 100),
        total: r.total,
        predikat: r.predikat,
      });
    }
  }
  return { baris, bobot: sekarang };
}

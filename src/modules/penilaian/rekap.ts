// Rekap nilai seperti lembar "REKAP_NILAI": satu baris per pegawai per periode, nilai dan nilai x bobot.
import { db } from "@/lib/db";
import { LABEL_SEMESTER } from "@/modules/periode/schema";
import { muatKonfigurasi } from "./hitung";
import { matriksKompetensiPeriode, nilaiPeriode, type BarisNilai } from "./queries";
import { tingkat } from "@/lib/scoring/engine";
import { TINGKAT_KINERJA, TINGKAT_POTENSI } from "./label";

const PREDIKAT = ["KURANG_BAIK", "CUKUP_BAIK", "BAIK", "SANGAT_BAIK"] as const;

type Bobot = { pendidikan: number; kompetensi: number; kinerja: number; kedisiplinan?: number };

/** Satu tendik pada periode tahunan (Ganjil/Genap). */
export type RingkasanTahun = {
  pegawaiId: string;
  unitKerja: string;
  nama: string;
  jabatan: string;
  ganjil: number | null;
  genap: number | null;
  jumlah: number;
  rata: number;
  predikat: (typeof PREDIKAT)[number];
  tingkatPotensi: (typeof TINGKAT_POTENSI)[number];
  tingkatKinerja: (typeof TINGKAT_KINERJA)[number];
};

const dua = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

export async function hitungRekapPeriode(
  periode: Parameters<typeof matriksKompetensiPeriode>[0],
  rows: BarisNilai[],
) {
  const { matriks, cfg } = await matriksKompetensiPeriode(periode, rows);
  const { bobot } = cfg;
  const nilai = rows.map((r, i) => {
    const pendidikan = matriks.pendidikan[i].nilai;
    const pendidikanBobot = dua(matriks.pendidikan[i].total);
    // Sama dengan "Total Nilai (25%)" di menu Nilai Kompetensi.
    const kompetensi = matriks.akhirPersen[i];
    const kompetensiBobot = dua((kompetensi * bobot.kompetensi) / 100);
    const kinerjaBobot = dua((r.nilaiKinerja * bobot.kinerja) / 100);
    const kedisiplinanBobot = dua((r.nilaiKedisiplinan * (bobot.kedisiplinan ?? 0)) / 100);
    const total = dua(Math.min(100, pendidikanBobot + kompetensiBobot + kinerjaBobot + kedisiplinanBobot));
    return {
      pendidikan: dua(pendidikan),
      pendidikanBobot,
      kompetensi: dua(kompetensi),
      kompetensiBobot,
      kinerja: r.nilaiKinerja,
      kinerjaBobot,
      kedisiplinan: r.nilaiKedisiplinan,
      kedisiplinanBobot,
      total,
      predikat: PREDIKAT[tingkat(total, cfg.ambang)],
    };
  });
  return { nilai, bobot, matriks };
}

/** Periode lama lebih dulu. Hanya pegawai yang sudah punya nilai kinerja, karena tanpa itu tidak ada total. */
export async function rekapNilai(filter: { periodeId?: string; unitId?: string; pegawaiId?: string }) {
  const periode = await db.periode.findMany({ where: { id: filter.periodeId }, orderBy: { mulai: "asc" } });
  const sekarang: Bobot = (await muatKonfigurasi(db)).bobot;


  // ponytail: periode terbuka dihitung saat dibaca; cukup untuk puluhan pegawai dan belasan periode.
  const barisSemester = async (p: (typeof periode)[number]) => {
    const rows = (await nilaiPeriode(p, filter.pegawaiId)).filter(
      (r) => r.adaKinerja && (!filter.unitId || r.unitKerjaId === filter.unitId),
    );
    if (!rows.length) return [];
    const { nilai } = await hitungRekapPeriode(p, rows);
    return rows.map((r, i) => ({
      kunci: `${p.id}-${r.pegawaiId}`,
      periodeId: p.id,
      tahunAkademik: p.tahunAkademik,
      semester: LABEL_SEMESTER[p.semester],
      kodeSemester: p.semester,
      tingkatPotensi: r.tingkatPotensi,
      tingkatKinerja: r.tingkatKinerja,
      potensiMentah: r.potensi,
      kinerjaMentah: r.nilaiKinerja,
      pegawaiId: r.pegawaiId,
      nama: r.nama,
      jabatan: r.jabatan,
      unitKerja: r.unitKerja,
      ...nilai[i],
    }));
  };

  const baris: Awaited<ReturnType<typeof barisSemester>> = [];
  const ringkasan: RingkasanTahun[] = [];
  let tahunan: string | null = null;
  // Periode semester saling bebas: dihitung bersamaan, lalu disusun menurut urutan periode semula.
  const perSemester = await Promise.all(periode.map((p) => (p.semester === "GANJIL_GENAP" ? null : barisSemester(p))));
  for (const [i, p] of periode.entries()) {
    if (p.semester !== "GANJIL_GENAP") {
      baris.push(...perSemester[i]!);
      continue;
    }
    // Di "Semua periode" baris Ganjil dan Genap sudah tampil sebagai periodenya sendiri; jangan ganda.
    if (!filter.periodeId) continue;
    // Periode setahun: tabel utama tetap per semester; ringkasan per tendik: total Ganjil, total Genap, jumlah, rata-rata.
    tahunan = p.tahunAkademik;
    const semester = await db.periode.findMany({
      where: { tahunAkademik: p.tahunAkademik, semester: { in: ["GANJIL", "GENAP"] } },
      orderBy: { mulai: "asc" },
    });
    const rows = (await Promise.all(semester.map(barisSemester))).flat();
    baris.push(...rows);
    const { ambang } = await muatKonfigurasi(db);
    for (const [pegawaiId, milik] of Map.groupBy(rows, (r) => r.pegawaiId)) {
      const total = (kode: string) => milik.find((r) => r.kodeSemester === kode)?.total ?? null;
      const jumlah = dua(milik.reduce((a, r) => a + r.total, 0));
      const rata = dua(jumlah / milik.length); // semester yang kosong tidak dihitung sebagai nol
      const purata = (k: "potensiMentah" | "kinerjaMentah") => milik.reduce((a, r) => a + r[k], 0) / milik.length;
      ringkasan.push({
        pegawaiId, unitKerja: milik[0].unitKerja, nama: milik[0].nama, jabatan: milik[0].jabatan,
        ganjil: total("GANJIL"), genap: total("GENAP"), jumlah, rata, predikat: PREDIKAT[tingkat(rata, ambang)],
        // Kategori tahunan: potensi dan kinerja rata-rata dua semester, dinilai dengan ambang yang sama.
        tingkatPotensi: TINGKAT_POTENSI[tingkat(purata("potensiMentah"), ambang)],
        tingkatKinerja: TINGKAT_KINERJA[tingkat(purata("kinerjaMentah"), ambang)],
      });
    }
    ringkasan.sort((a, b) => a.nama.localeCompare(b.nama, "id"));
  }
  return { baris, bobot: sekarang, tahunan, ringkasan };
}

type KolomRata = "pendidikan" | "pendidikanBobot" | "kompetensi" | "kompetensiBobot" | "kinerja" | "kinerjaBobot" | "kedisiplinan" | "kedisiplinanBobot" | "total";

/** Rata-rata nilai satu orang dari beberapa semester; predikat dihitung ulang dari total rata-rata. */
export async function rerataSemester(daftar: Record<KolomRata, number>[]) {
  const rata = (k: KolomRata) => dua(daftar.reduce((a, r) => a + r[k], 0) / daftar.length);
  const total = rata("total");
  const { ambang } = await muatKonfigurasi(db);
  return {
    pendidikan: rata("pendidikan"), pendidikanBobot: rata("pendidikanBobot"),
    kompetensi: rata("kompetensi"), kompetensiBobot: rata("kompetensiBobot"),
    kinerja: rata("kinerja"), kinerjaBobot: rata("kinerjaBobot"),
    kedisiplinan: rata("kedisiplinan"), kedisiplinanBobot: rata("kedisiplinanBobot"),
    total, predikat: PREDIKAT[tingkat(total, ambang)],
  };
}

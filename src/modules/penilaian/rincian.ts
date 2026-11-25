// Rincian kompetensi per level, susunannya seperti lembar "NILAI KOMPETENSI". Murni, tanpa I/O.
// Nilai akhirnya diambil dari mesin penilaian agar tidak pernah berbeda dengan menu Penilaian.
import { hitungPenilaian, type ItemDiterima, type Konfigurasi } from "@/lib/scoring/engine";

const LEVEL = { INTERNASIONAL: "Internasional", NASIONAL: "Nasional", REGIONAL: "Regional", LOKAL: "Lokal" };
const JENJANG = { S3: "S-3", S2: "S-2", S1: "S-1", D4: "D-4", D3: "D-3", D2: "D-2", D1: "D-1", SMA: "SMA/sederajat" };
const PERAN = {
  KETUA: "Ketua", WAKIL: "Wakil", SEKRETARIS: "Sekretaris",
  BENDAHARA: "Bendahara", KOORDINATOR: "Koordinator", ANGGOTA: "Anggota",
};
const PRESTASI = Object.fromEntries(
  Object.entries(LEVEL).flatMap(([k, v]) => [[`${k}:JUARA`, `${v} - Juara`], [`${k}:PESERTA`, `${v} - Peserta`]]),
);

function baris(label: Record<string, string>, skor: Record<string, number>, kunci: string[]) {
  return Object.entries(label).map(([k, nama]) => {
    const jumlah = kunci.filter((x) => x === k).length;
    return { label: nama, skor: skor[k] ?? 0, jumlah, poin: jumlah * (skor[k] ?? 0) };
  });
}

export function rincianKompetensi(item: ItemDiterima, cfg: Konfigurasi) {
  const h = hitungPenilaian(item, { progja: 0, kuesioner: 0 }, cfg);
  const s = cfg.skor;
  const sertifikasi = (p: { kategori: string }) => p.kategori === "SERTIFIKASI_KOMPETENSI";
  const kelompok = (nama: string, isi: ReturnType<typeof baris>, plafon: number, bobot: number, nilai: number) => ({
    nama,
    baris: isi,
    poin: isi.reduce((a, b) => a + b.poin, 0),
    plafon,
    bobot,
    nilai,
  });
  return {
    pendidikan: {
      // Tanpa poin: hanya jenjang tertinggi yang dinilai, tidak dijumlahkan.
      baris: baris(JENJANG, s.pendidikan, item.pendidikan.map((p) => p.jenjang)).map(
        ({ label, skor, jumlah }) => ({ label, skor, jumlah }),
      ),
      nilai: h.nPendidikan,
    },
    kelompok: [
      kelompok(
        "Pelatihan",
        baris(LEVEL, s.levelPelatihan, item.pelatihan.filter((p) => !sertifikasi(p)).map((p) => p.level)),
        cfg.plafon.pelatihan, cfg.bobot.pelatihan, h.nPelatihan,
      ),
      kelompok(
        "Sertifikasi Profesi",
        baris(LEVEL, s.levelSertifikasi, item.pelatihan.filter(sertifikasi).map((p) => p.level)),
        cfg.plafon.sertifikasi, cfg.bobot.sertifikasi, h.nSertifikasi,
      ),
      kelompok(
        "Prestasi",
        baris(PRESTASI, s.prestasi, item.prestasi.map((p) => `${p.level}:${p.hasil}`)),
        cfg.plafon.prestasi, cfg.bobot.prestasi, h.nPrestasi,
      ),
      kelompok(
        "Organisasi/Kepanitiaan",
        baris(PERAN, s.organisasi, item.organisasi.map((o) => o.peran)),
        cfg.plafon.organisasi, cfg.bobot.organisasi, h.nOrganisasi,
      ),
    ],
    kompetensi: h.nKompetensi,
  };
}

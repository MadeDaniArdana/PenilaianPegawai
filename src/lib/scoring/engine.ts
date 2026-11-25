// Fungsi murni, disalin dari Document Pendukung/Schema Database.md. Tanpa I/O.
export type Konfigurasi = {
  bobot: { pendidikan: number; kompetensi: number; kinerja: number;
           pelatihan: number; sertifikasi: number; prestasi: number; organisasi: number };
  plafon: { pelatihan: number; sertifikasi: number; prestasi: number; organisasi: number };
  skor: {
    pendidikan: Record<string, number>;       // S3: 100, S2: 90, ...
    levelPelatihan: Record<string, number>;   // NASIONAL: 90, ...
    levelSertifikasi: Record<string, number>;
    prestasi: Record<string, number>;         // "NASIONAL:JUARA": 80, ...
    organisasi: Record<string, number>;       // KETUA: 100, ...
  };
  ambang: { cukup: number; baik: number; sangatBaik: number }; // 45, 65, 85
};

export type ItemDiterima = {
  pendidikan: { jenjang: string }[];
  pelatihan: { kategori: string; level: string }[];
  prestasi: { level: string; hasil: string }[];
  organisasi: { peran: string }[];
};

const klip = (n: number) => Math.min(100, Math.max(0, n));
const nilaiDariPoin = (poin: number, plafon: number) => klip((poin / plafon) * 100);
const jumlah = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

export function tingkat(n: number, a: Konfigurasi["ambang"]): 0 | 1 | 2 | 3 {
  return n >= a.sangatBaik ? 3 : n >= a.baik ? 2 : n >= a.cukup ? 1 : 0;
}

export function hitungPenilaian(
  item: ItemDiterima,
  kinerja: { progja: number; kuesioner: number },
  cfg: Konfigurasi,
) {
  const s = cfg.skor;
  const b = cfg.bobot;

  const nPendidikan = Math.max(0, ...item.pendidikan.map((p) => s.pendidikan[p.jenjang] ?? 0));

  const pelatihan = item.pelatihan.filter((p) => p.kategori !== "SERTIFIKASI_KOMPETENSI");
  const sertifikasi = item.pelatihan.filter((p) => p.kategori === "SERTIFIKASI_KOMPETENSI");

  const nPelatihan = nilaiDariPoin(jumlah(pelatihan.map((p) => s.levelPelatihan[p.level] ?? 0)), cfg.plafon.pelatihan);
  const nSertifikasi = nilaiDariPoin(jumlah(sertifikasi.map((p) => s.levelSertifikasi[p.level] ?? 0)), cfg.plafon.sertifikasi);
  const nPrestasi = nilaiDariPoin(jumlah(item.prestasi.map((p) => s.prestasi[`${p.level}:${p.hasil}`] ?? 0)), cfg.plafon.prestasi);
  const nOrganisasi = nilaiDariPoin(jumlah(item.organisasi.map((o) => s.organisasi[o.peran] ?? 0)), cfg.plafon.organisasi);

  const nKompetensi =
    (b.pelatihan * nPelatihan + b.sertifikasi * nSertifikasi +
     b.prestasi * nPrestasi + b.organisasi * nOrganisasi) / b.kompetensi;

  const nKinerja = (kinerja.progja + kinerja.kuesioner) / 2;
  const total = (b.pendidikan * nPendidikan + b.kompetensi * nKompetensi + b.kinerja * nKinerja) / 100;
  const potensi = (nPendidikan + nKompetensi) / 2;

  const idxPotensi = tingkat(potensi, cfg.ambang);
  const idxKinerja = tingkat(nKinerja, cfg.ambang);
  const jumlahIdx = idxPotensi + idxKinerja; // 0..6
  const kategoriTalenta =
    jumlahIdx <= 1 ? "SANGAT_RENDAH" : jumlahIdx === 2 ? "RENDAH" :
    jumlahIdx === 3 ? "SEDANG" : jumlahIdx === 4 ? "TINGGI" : "SANGAT_TINGGI";
  const predikat = ["KURANG_BAIK", "CUKUP_BAIK", "BAIK", "SANGAT_BAIK"][tingkat(total, cfg.ambang)];

  return { nPendidikan, nPelatihan, nSertifikasi, nPrestasi, nOrganisasi,
           nKompetensi, nKinerja, total, potensi, predikat, idxPotensi, idxKinerja, kategoriTalenta };
}

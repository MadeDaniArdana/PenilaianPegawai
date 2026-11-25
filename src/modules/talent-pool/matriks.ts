import type { BarisNilai } from "@/modules/penilaian/queries";
import { TINGKAT_KINERJA, TINGKAT_POTENSI } from "@/modules/penilaian/label";

/** matriks[potensi][kinerja]. Pegawai tanpa nilai kinerja tidak ditempatkan. */
export function susunMatriks(rows: BarisNilai[]) {
  const matriks: BarisNilai[][][] = TINGKAT_POTENSI.map(() => TINGKAT_KINERJA.map(() => []));
  for (const r of rows) {
    if (!r.adaKinerja) continue;
    matriks[TINGKAT_POTENSI.indexOf(r.tingkatPotensi)][TINGKAT_KINERJA.indexOf(r.tingkatKinerja)].push(r);
  }
  return matriks;
}

import { catatAudit } from "@/lib/audit";
import { db } from "@/lib/db";
import { GalatBisnis } from "@/lib/hasil";

export async function simpanKinerja(
  periodeId: string,
  pegawaiId: string,
  d: { ketercapaianProgja: number; kuesioner: number },
  aktorId: string,
) {
  // Serializable: tidak boleh menyelip di tengah penutupan periode.
  await db.$transaction(
    async (tx) => {
      const periode = await tx.periode.findUnique({ where: { id: periodeId } });
      if (!periode) throw new GalatBisnis("Periode tidak ditemukan.");
      if (periode.ditutup) throw new GalatBisnis("Periode sudah ditutup; nilainya tidak dapat diubah.");
      const pegawai = await tx.pegawai.findFirst({ where: { id: pegawaiId, status: "AKTIF", dihapusPada: null } });
      if (!pegawai) throw new GalatBisnis("Pegawai tidak aktif atau tidak ditemukan.");

      const kunci = { pegawaiId_periodeId: { pegawaiId, periodeId } };
      const sebelum = await tx.kinerja.findUnique({ where: kunci });
      const sesudah = await tx.kinerja.upsert({
        where: kunci,
        create: { pegawaiId, periodeId, ...d, diinputOlehId: aktorId },
        update: { ...d, diinputOlehId: aktorId },
      });
      await catatAudit(tx, {
        aktorId,
        aksi: "KINERJA_SIMPAN",
        entitas: "kinerja",
        entitasId: sesudah.id,
        sebelum,
        sesudah,
      });
    },
    { isolationLevel: "Serializable" },
  );
}

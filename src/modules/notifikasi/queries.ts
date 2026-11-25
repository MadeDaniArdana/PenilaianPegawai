import { db } from "@/lib/db";

/** penerimaId selalu userId dari sesi. */
export async function notifikasiSaya(penerimaId: string) {
  const [belum, daftar] = await Promise.all([
    db.notifikasi.count({ where: { penerimaId, dibaca: false } }),
    db.notifikasi.findMany({
      where: { penerimaId },
      orderBy: { createdAt: "desc" },
      take: 10,
      select: { id: true, judul: true, tautan: true, dibaca: true, createdAt: true },
    }),
  ]);
  return { belum, daftar };
}

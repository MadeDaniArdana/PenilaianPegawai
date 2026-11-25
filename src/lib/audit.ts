import type { Tx } from "@/lib/db";

type Catatan = {
  aktorId: string;
  aksi: string;
  entitas: string;
  entitasId: string;
  sebelum?: unknown;
  sesudah?: unknown;
};

const json = (v: unknown) => (v === undefined || v === null ? undefined : JSON.parse(JSON.stringify(v)));

/** Selalu dipanggil dengan `tx` yang sama dengan perubahan datanya. Jangan kirim passwordHash. */
export async function catatAudit(tx: Tx, c: Catatan) {
  await tx.auditLog.create({ data: { ...c, sebelum: json(c.sebelum), sesudah: json(c.sesudah) } });
}

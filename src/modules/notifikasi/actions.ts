"use server";

import { z } from "zod";
import { db } from "@/lib/db";
import { requireRole } from "@/lib/rbac";

/** Tanpa id = tandai semua. Hanya notifikasi milik sendiri yang bisa tersentuh. */
export async function tandaiDibacaAction(id?: string) {
  const sesi = await requireRole("KEPEGAWAIAN", "PEGAWAI", "SATPAM");
  await db.notifikasi.updateMany({
    where: { penerimaId: sesi.userId, id: id ? z.uuid().parse(id) : undefined, dibaca: false },
    data: { dibaca: true },
  });
}

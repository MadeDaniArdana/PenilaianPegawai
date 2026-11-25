import { z } from "zod";
import { Prisma } from "@/generated/prisma/client";

export type Hasil<T = void> =
  | { ok: true; data: T }
  | { ok: false; pesan: string; errors?: Record<string, string> };

/** Kesalahan yang pesannya aman ditampilkan ke pengguna. */
export class GalatBisnis extends Error {
  constructor(
    pesan: string,
    readonly errors?: Record<string, string>,
  ) {
    super(pesan);
  }
}

/** Panggil SETELAH requireRole, supaya redirect/notFound tidak tertangkap di sini. */
export async function jalankan<T>(fn: () => Promise<T>): Promise<Hasil<T>> {
  try {
    return { ok: true, data: await fn() };
  } catch (e) {
    if (e instanceof GalatBisnis) return { ok: false, pesan: e.message, errors: e.errors };
    if (e instanceof z.ZodError) {
      const errors: Record<string, string> = {};
      for (const i of e.issues) errors[i.path.join(".")] ??= i.message;
      return { ok: false, pesan: "Periksa kembali isian yang ditandai.", errors };
    }
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
      return { ok: false, pesan: "Data yang sama sudah ada." };
    }
    // Dua transaksi Serializable bertabrakan.
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2034") {
      return { ok: false, pesan: "Data sedang diubah pengguna lain. Coba lagi." };
    }
    throw e;
  }
}

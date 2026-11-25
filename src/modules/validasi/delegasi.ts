// Keempat tabel rekam jejak punya kolom validasi yang sama; satu tipe cukup untuk mengaksesnya.
import type { Tx } from "@/lib/db";
import type { StatusValidasi } from "@/generated/prisma/enums";
import type { DefJenis } from "./tipe";

export type Item = {
  id: string;
  pegawaiId: string;
  status: StatusValidasi;
  berkasId: string | null;
  catatanValidasi: string | null;
  diajukanPada: Date | null;
  updatedAt: Date;
  [kolom: string]: unknown;
};

type Arg = Record<string, unknown>;

export type Delegasi = {
  findFirst(a: Arg): Promise<Item | null>;
  findMany(a: Arg): Promise<Item[]>;
  create(a: Arg): Promise<Item>;
  updateMany(a: Arg): Promise<{ count: number }>;
  deleteMany(a: Arg): Promise<{ count: number }>;
  count(a?: Arg): Promise<number>;
};

export const delegasi = (tx: Tx, def: DefJenis) => (tx as unknown as Record<DefJenis["slug"], Delegasi>)[def.slug];

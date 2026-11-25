import { randomInt } from "node:crypto";
import { hash, verify } from "@node-rs/argon2";

// Default @node-rs/argon2 = argon2id.
export const hashSandi = (sandi: string) => hash(sandi);
export const cocokSandi = (hashTersimpan: string, sandi: string) => verify(hashTersimpan, sandi);

// Tanpa karakter yang mirip (0/O, 1/l/I) supaya mudah diketik ulang.
const ABJAD = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export const buatSandiAwal = () => Array.from({ length: 12 }, () => ABJAD[randomInt(ABJAD.length)]).join("");

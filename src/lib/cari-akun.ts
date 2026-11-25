import { db } from "@/lib/db";

/**
 * Pegawai masuk dengan NIK, Kepegawaian dengan email. NIK tidak boleh berisi "@" (lihat skema pegawai),
 * jadi satu kolom isian cukup. Email pegawai bersifat opsional dan bukan pengenal login.
 */
export async function cariAkun(identitas: string) {
  const isi = identitas.trim();
  if (!isi) return null;
  const include = { pegawai: true };
  return isi.includes("@")
    ? db.user.findFirst({ where: { email: isi.toLowerCase(), peran: "KEPEGAWAIAN" }, include })
    : db.user.findFirst({ where: { peran: "PEGAWAI", pegawai: { nik: isi } }, include });
}

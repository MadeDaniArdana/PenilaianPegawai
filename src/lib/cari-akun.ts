import { db } from "@/lib/db";

/**
 * Pegawai dan satpam masuk dengan NIK, Kepegawaian dengan email. NIK tidak boleh berisi "@" (lihat skema pegawai),
 * jadi satu kolom isian cukup. NIK pegawai dan NIK satpam dijaga tidak pernah sama, jadi pengenalnya tidak ambigu.
 * Email pegawai/satpam bukan pengenal login.
 */
export async function cariAkun(identitas: string) {
  const isi = identitas.trim();
  if (!isi) return null;
  const include = { pegawai: true, satpam: true };
  return isi.includes("@")
    ? db.user.findFirst({ where: { email: isi.toLowerCase(), peran: "KEPEGAWAIAN" }, include })
    : db.user.findFirst({
        where: { OR: [{ peran: "PEGAWAI", pegawai: { nik: isi } }, { peran: "SATPAM", satpam: { nik: isi } }] },
        include,
      });
}

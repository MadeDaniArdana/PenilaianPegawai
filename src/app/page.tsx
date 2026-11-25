import { redirect } from "next/navigation";
import { requireRole } from "@/lib/rbac";

export default async function Awal() {
  const sesi = await requireRole("KEPEGAWAIAN", "PEGAWAI");
  redirect(sesi.peran === "KEPEGAWAIAN" ? "/beranda" : "/profil");
}

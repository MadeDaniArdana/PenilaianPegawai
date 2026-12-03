import { redirect } from "next/navigation";
import { requireRole } from "@/lib/rbac";

/** Pegawai ke /saya, Satpam ke area satpam, Kepegawaian ke Dashboard Pegawai (pindah dashboard lewat tombol di header). */
export default async function Awal() {
  const sesi = await requireRole("KEPEGAWAIAN", "PEGAWAI", "SATPAM");
  if (sesi.peran === "PEGAWAI") redirect("/saya");
  if (sesi.peran === "SATPAM") redirect("/satpam-saya/beranda");
  redirect("/beranda");
}

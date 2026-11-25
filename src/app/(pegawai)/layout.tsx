import { Kerangka } from "@/components/kerangka";
import { requireRole } from "@/lib/rbac";

// Layout tidak dijalankan ulang tiap navigasi: setiap halaman tetap memanggil requirePegawai sendiri.
export default async function Layout({ children }: { children: React.ReactNode }) {
  return <Kerangka sesi={await requireRole("PEGAWAI")}>{children}</Kerangka>;
}

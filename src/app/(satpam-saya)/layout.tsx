import { Kerangka } from "@/components/kerangka";
import { requireRole } from "@/lib/rbac";

// Area satpam yang login: hanya data miliknya sendiri. Setiap halaman tetap memanggil requireSatpam sendiri.
export default async function Layout({ children }: { children: React.ReactNode }) {
  return <Kerangka sesi={await requireRole("SATPAM")}>{children}</Kerangka>;
}

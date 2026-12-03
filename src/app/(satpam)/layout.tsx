import { Kerangka } from "@/components/kerangka";
import { requireRole } from "@/lib/rbac";

// Dashboard Satpam hanya untuk akun Kepegawaian. Setiap halaman tetap memanggil requireRole sendiri.
export default async function Layout({ children }: { children: React.ReactNode }) {
  return (
    <Kerangka sesi={await requireRole("KEPEGAWAIAN")} dashboard="satpam">
      {children}
    </Kerangka>
  );
}

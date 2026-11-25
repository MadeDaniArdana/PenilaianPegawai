import { requireRole } from "@/lib/rbac";
import { Impor } from "./impor";

export default async function ImporPegawai() {
  await requireRole("KEPEGAWAIAN");
  return <Impor />;
}

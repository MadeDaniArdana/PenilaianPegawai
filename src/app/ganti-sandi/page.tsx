import { requireSesi } from "@/lib/rbac";
import { Formulir } from "./formulir";

export default async function GantiSandi() {
  const sesi = await requireSesi();
  return <Formulir wajib={sesi.wajibGantiSandi} />;
}

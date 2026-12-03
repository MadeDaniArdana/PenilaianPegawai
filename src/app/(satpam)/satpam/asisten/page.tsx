import { notFound } from "next/navigation";
import { AsistenChat } from "@/components/asisten-chat";
import { aiAktif } from "@/lib/ai";
import { requireRole } from "@/lib/rbac";

export default async function AsistenSatpam() {
  await requireRole("KEPEGAWAIAN");
  if (!aiAktif()) notFound();
  return <AsistenChat />;
}

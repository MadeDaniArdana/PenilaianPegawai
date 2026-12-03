"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { putuskanSatpamAction } from "@/modules/satpam/actions";

export function KeputusanSatpam({ jenis, id }: { jenis: string; id: string }) {
  const [catatan, setCatatan] = useState("");
  const [proses, mulai] = useTransition();
  const router = useRouter();

  const putuskan = (keputusan: "terima" | "tolak") =>
    mulai(async () => {
      const hasil = await putuskanSatpamAction(jenis, id, keputusan, catatan);
      if (hasil.ok) toast.success(keputusan === "terima" ? "Data diverifikasi." : "Data ditolak.");
      else toast.error(hasil.pesan);
      router.replace("/satpam/validasi"); // item berikutnya otomatis terbuka
      router.refresh();
    });

  return (
    <div className="mt-4 grid gap-2 border-t pt-4">
      <Label htmlFor="catatan">Catatan (wajib bila ditolak)</Label>
      <textarea
        id="catatan"
        rows={3}
        maxLength={1000}
        value={catatan}
        onChange={(e) => setCatatan(e.target.value)}
        className="w-full rounded-lg border border-input p-2 outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
      />
      <div className="flex justify-between gap-2">
        <Button variant="destructive" size="lg" disabled={proses || !catatan.trim()} onClick={() => putuskan("tolak")}>
          Tolak
        </Button>
        <Button size="lg" disabled={proses} onClick={() => putuskan("terima")}>
          Terima
        </Button>
      </div>
    </div>
  );
}

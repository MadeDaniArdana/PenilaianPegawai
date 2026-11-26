"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { Konfirmasi } from "@/components/konfirmasi";
import { Button } from "@/components/ui/button";
import { angka } from "@/modules/penilaian/label";
import { tutupPeriodeAction } from "@/modules/penilaian/actions";

export function TombolPenilaian({
  periodeId,
  nama,
  jumlah,
  aktif,
  belumBerakhir,
}: {
  periodeId: string;
  nama: string;
  jumlah: number;
  aktif: boolean;
  /** Tanggal selesai periode bila belum lewat. */
  belumBerakhir?: string;
}) {
  const router = useRouter();
  const [tanya, setTanya] = useState(false);
  const [galat, setGalat] = useState<string>();

  return (
    <>
      <Button variant="outline" size="lg" onClick={() => router.refresh()}>
        Hitung Ulang
      </Button>
      {aktif && (
        <Button size="lg" onClick={() => setTanya(true)}>
          Tutup Periode
        </Button>
      )}
      {galat && (
        <p role="alert" className="w-full rounded-lg bg-red-50 p-3 text-red-900">
          {galat}
        </p>
      )}
      {tanya && (
        <Konfirmasi
          judul="Tutup periode?"
          pesan={`${belumBerakhir ? `PERHATIAN: periode ini baru berakhir ${belumBerakhir}. ` : ""}Menutup periode ${nama} akan mengunci nilai ${jumlah} pegawai dan tidak dapat dibatalkan. Lanjutkan?`}
          tombol="Tutup Periode"
          berbahaya
          tutup={() => setTanya(false)}
          lanjut={async () => {
            setGalat(undefined);
            const hasil = await tutupPeriodeAction(periodeId);
            if (!hasil.ok) return setGalat(hasil.pesan);
            toast.success(`Periode terkunci: ${hasil.data.jumlah} pegawai, rata-rata ${angka(hasil.data.rerata)}.`);
            router.push(`/penilaian?periode=${periodeId}`);
            router.refresh();
          }}
        />
      )}
    </>
  );
}

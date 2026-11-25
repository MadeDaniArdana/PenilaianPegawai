"use client";

import { useRef, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { hapusTtdAction, simpanTtdAction } from "@/modules/ttd/actions";

export function FormulirTtd({ pegawaiId, nama, ada }: { pegawaiId: string; nama: string; ada: boolean }) {
  const [proses, mulai] = useTransition();
  const form = useRef<HTMLFormElement>(null);

  function kirim(aksi: () => ReturnType<typeof hapusTtdAction>, pesan: string) {
    mulai(async () => {
      const hasil = await aksi();
      if (hasil.ok) {
        toast.success(pesan);
        form.current?.reset();
      } else toast.error(hasil.pesan);
    });
  }

  return (
    <form
      ref={form}
      className="grid gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        kirim(() => simpanTtdAction(pegawaiId, data), "Tanda tangan disimpan.");
      }}
    >
      <Input name="gambar" type="file" accept="image/png,image/jpeg" aria-label={`Gambar tanda tangan ${nama}`} required className="h-11 pt-2 sm:h-9 sm:pt-1" />
      <div className="flex gap-2">
        <Button size="lg" disabled={proses}>
          {ada ? "Ganti gambar" : "Simpan gambar"}
        </Button>
        {ada && (
          <Button
            type="button"
            size="lg"
            variant="destructive"
            disabled={proses}
            onClick={() => kirim(() => hapusTtdAction(pegawaiId), "Tanda tangan dihapus.")}
          >
            Hapus
          </Button>
        )}
      </div>
    </form>
  );
}

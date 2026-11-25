"use client";

import { useState } from "react";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";

export function Konfirmasi({
  judul,
  pesan,
  tombol,
  berbahaya,
  lanjut,
  tutup,
}: {
  judul: string;
  pesan: string;
  tombol: string;
  berbahaya?: boolean;
  lanjut: () => Promise<void>;
  tutup: () => void;
}) {
  const [proses, setProses] = useState(false);
  return (
    <AlertDialog open onOpenChange={(o) => !o && tutup()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{judul}</AlertDialogTitle>
          <AlertDialogDescription>{pesan}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Batal</AlertDialogCancel>
          <Button
            variant={berbahaya ? "destructive" : "default"}
            disabled={proses}
            onClick={async () => {
              setProses(true);
              await lanjut();
              tutup();
            }}
          >
            {tombol}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

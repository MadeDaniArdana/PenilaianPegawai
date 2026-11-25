"use client";

import { Button } from "@/components/ui/button";

export default function Galat({ reset }: { reset: () => void }) {
  return (
    <div role="alert" className="grid justify-items-start gap-3 p-6">
      <p>Terjadi kesalahan saat memuat halaman.</p>
      <Button size="lg" onClick={reset}>
        Coba Lagi
      </Button>
    </div>
  );
}

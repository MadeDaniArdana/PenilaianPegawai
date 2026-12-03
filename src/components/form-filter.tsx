"use client";

import { useRouter } from "next/navigation";
import { useRef, useTransition } from "react";
import { Button } from "@/components/ui/button";

/**
 * Formulir filter yang langsung berlaku: pilihan berubah -> langsung, ketikan -> setelah jeda singkat.
 * Filter tetap ada di URL (bisa dibagikan, tombol Kembali jalan). Tidak ada tombol Terapkan.
 * Input tersembunyi (mis. sort, per) ikut terkirim dan tidak ikut dikosongkan oleh Reset.
 */
export function FormFilter({ action, className, reset = true, children }: { action: string; className?: string; reset?: boolean; children: React.ReactNode }) {
  const router = useRouter();
  const form = useRef<HTMLFormElement>(null);
  const jeda = useRef<ReturnType<typeof setTimeout>>(undefined);
  const [proses, mulai] = useTransition();

  function kirim() {
    clearTimeout(jeda.current);
    const q = new URLSearchParams();
    new FormData(form.current!).forEach((v, k) => {
      if (typeof v === "string" && v.trim()) q.set(k, v.trim());
    });
    mulai(() => router.replace(q.size ? `${action}?${q}` : action, { scroll: false }));
  }

  function kosongkan() {
    for (const el of Array.from(form.current!.elements)) {
      if ((el instanceof HTMLInputElement && el.type !== "hidden" && el.type !== "submit") || el instanceof HTMLSelectElement) el.value = "";
    }
    kirim();
  }

  return (
    <form
      ref={form}
      action={action}
      aria-busy={proses}
      className={className}
      onSubmit={(e) => {
        e.preventDefault();
        kirim();
      }}
      onChange={(e) => {
        const t = e.target;
        // Kolom teks menunggu pengguna berhenti mengetik; pilihan lain langsung.
        if (t instanceof HTMLInputElement && ["text", "search"].includes(t.type)) {
          clearTimeout(jeda.current);
          jeda.current = setTimeout(kirim, 350);
        } else kirim();
      }}
    >
      {children}
      {reset && (
        <Button type="button" variant="outline" size="lg" className="h-11 sm:h-9" onClick={kosongkan}>
          Reset
        </Button>
      )}
    </form>
  );
}

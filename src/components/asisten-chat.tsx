"use client";

import { Bot, Eraser, Send, User } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { tanyaAsistenAction } from "@/modules/asisten/actions";

type Pesan = { role: "user" | "assistant"; content: string };
const KUNCI = "asisten_chat";
const CONTOH = ["Siapa pegawai dengan nilai tertinggi?", "Pegawai lulusan S3 siapa saja?", "Berapa jumlah satpam per tim?", "Di mana input tes fisik satpam?"];

/** **tebal** dan [teks](/alamat-internal); selain itu teks biasa. */
function Baris({ teks }: { teks: string }) {
  const bagian = teks.split(/(\*\*[^*]+\*\*|\[[^\]]+\]\(\/[^)\s]*\))/g);
  return (
    <>
      {bagian.map((b, i) => {
        const tebal = /^\*\*([^*]+)\*\*$/.exec(b);
        if (tebal) return <strong key={i}>{tebal[1]}</strong>;
        const tautan = /^\[([^\]]+)\]\((\/[^)\s]*)\)$/.exec(b);
        if (tautan && !tautan[2].startsWith("//"))
          return (
            <Link key={i} href={tautan[2]} className="font-medium text-primary underline">
              {tautan[1]}
            </Link>
          );
        return b;
      })}
    </>
  );
}

function Isi({ teks }: { teks: string }) {
  return (
    <div className="grid gap-1 break-words">
      {teks.split("\n").map((l, i) => {
        const daftar = /^\s*(?:[-*]|\d+\.)\s+(.*)$/.exec(l);
        return l.trim() === "" ? null : daftar ? (
          <p key={i} className="pl-4 -indent-4">
            • <Baris teks={daftar[1]} />
          </p>
        ) : (
          <p key={i}>
            <Baris teks={l} />
          </p>
        );
      })}
    </div>
  );
}

/** Ruang obrolan layar penuh. Percakapan disimpan di sessionStorage tab ini agar tidak hilang saat pindah menu. */
export function AsistenChat() {
  const [pesan, setPesan] = useState<Pesan[]>([]);
  const [teks, setTeks] = useState("");
  const [proses, mulai] = useTransition();
  const dasar = useRef<HTMLDivElement>(null);
  const siap = useRef(false);

  useEffect(() => {
    try {
      const simpan = sessionStorage.getItem(KUNCI);
      // eslint-disable-next-line react-hooks/set-state-in-effect
      if (simpan) setPesan(JSON.parse(simpan) as Pesan[]);
    } catch {}
    siap.current = true;
  }, []);

  useEffect(() => {
    if (siap.current) sessionStorage.setItem(KUNCI, JSON.stringify(pesan.slice(-40)));
    dasar.current?.scrollIntoView({ block: "end" });
  }, [pesan, proses]);

  function kirim(isi: string) {
    isi = isi.trim();
    if (!isi || proses) return;
    const baru: Pesan[] = [...pesan, { role: "user", content: isi }];
    setPesan(baru);
    setTeks("");
    mulai(async () => {
      const hasil = await tanyaAsistenAction(baru.slice(-10)).catch(() => null);
      const balasan = !hasil ? "Terjadi kesalahan di server. Coba lagi." : hasil.ok ? hasil.data.jawaban : hasil.pesan;
      setPesan((lama) => [...lama, { role: "assistant", content: balasan }]);
    });
  }

  return (
    <div className="kartu flex h-[calc(100vh-9rem)] min-h-96 flex-col overflow-hidden">
      <header className="flex items-center gap-3 border-b px-4 py-3">
        <span className="grid size-9 place-items-center rounded-full bg-primary text-primary-foreground">
          <Bot aria-hidden className="size-5" />
        </span>
        <div className="mr-auto">
          <h1 className="font-semibold leading-tight">Asisten AI</h1>
          <p className="text-xs text-muted-foreground">Tanya data pegawai, satpam, nilai, atau halaman. Hanya membaca, tidak mengubah data.</p>
        </div>
        <Button type="button" variant="outline" size="lg" disabled={!pesan.length || proses} onClick={() => setPesan([])}>
          <Eraser aria-hidden /> <span className="max-sm:sr-only">Percakapan baru</span>
        </Button>
      </header>

      <div className="flex-1 space-y-4 overflow-y-auto bg-muted/40 p-4" aria-live="polite">
        {pesan.length === 0 && (
          <div className="mx-auto mt-8 grid max-w-xl gap-2 text-center">
            <p className="text-muted-foreground">Halo! Silakan tanya apa saja tentang data di aplikasi ini.</p>
            <div className="flex flex-wrap justify-center gap-2">
              {CONTOH.map((c) => (
                <button key={c} type="button" onClick={() => kirim(c)} className="rounded-full border bg-card px-3 py-1.5 text-sm hover:bg-accent">
                  {c}
                </button>
              ))}
            </div>
          </div>
        )}
        {pesan.map((p, i) => (
          <div key={i} className={`flex items-end gap-2 ${p.role === "user" ? "flex-row-reverse" : ""}`}>
            <span className={`grid size-7 shrink-0 place-items-center rounded-full ${p.role === "user" ? "bg-primary text-primary-foreground" : "bg-card ring-1 ring-border"}`}>
              {p.role === "user" ? <User aria-hidden className="size-4" /> : <Bot aria-hidden className="size-4" />}
            </span>
            <div className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm md:max-w-[70%] ${p.role === "user" ? "rounded-br-sm bg-primary text-primary-foreground" : "rounded-bl-sm bg-card ring-1 ring-border"}`}>
              <Isi teks={p.content} />
            </div>
          </div>
        ))}
        {proses && (
          <div className="flex items-end gap-2">
            <span className="grid size-7 place-items-center rounded-full bg-card ring-1 ring-border">
              <Bot aria-hidden className="size-4" />
            </span>
            <div className="rounded-2xl rounded-bl-sm bg-card px-4 py-2.5 text-sm text-muted-foreground ring-1 ring-border">Sedang mengetik...</div>
          </div>
        )}
        <div ref={dasar} />
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          kirim(teks);
        }}
        className="flex items-center gap-2 border-t bg-card p-3"
      >
        <input
          value={teks}
          onChange={(e) => setTeks(e.target.value)}
          maxLength={1000}
          autoFocus
          placeholder="Tulis pertanyaan..."
          aria-label="Pertanyaan"
          className="h-11 flex-1 rounded-full border border-input bg-background px-4 outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
        />
        <Button type="submit" size="icon-lg" className="rounded-full" disabled={proses || !teks.trim()} aria-label="Kirim">
          <Send aria-hidden />
        </Button>
      </form>
    </div>
  );
}

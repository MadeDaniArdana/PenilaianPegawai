"use server";

import { z } from "zod";
import { aiAktif, chatAI, type PesanAI } from "@/lib/ai";
import { GalatBisnis, jalankan } from "@/lib/hasil";
import { requireRole } from "@/lib/rbac";
import { ALAT, eksekusiAlat } from "./alat";
import { daftarHalamanTeks, SYSTEM } from "./konteks";

const masukan = z
  .array(z.object({ role: z.enum(["user", "assistant"]), content: z.string().trim().min(1).transform((s) => s.slice(0, 1000)) }))
  .min(1)
  .max(10)
  .refine((m) => m.at(-1)?.role === "user", "Pesan terakhir harus dari pengguna.");

// ponytail: hitungan di memori satu proses (sama seperti batas-login); pindah ke database bila replika lebih dari satu.
const PUTARAN = 5;
const JENDELA_MS = 60_000;
const MAKS_PER_MENIT = 12;
const riwayat = new Map<string, number[]>();

function batasi(kunci: string, kini = Date.now()) {
  if (riwayat.size > 1000) riwayat.clear();
  const baru = (riwayat.get(kunci) ?? []).filter((t) => kini - t < JENDELA_MS);
  if (baru.length >= MAKS_PER_MENIT) throw new GalatBisnis("Terlalu banyak pertanyaan. Tunggu sebentar lalu coba lagi.");
  riwayat.set(kunci, [...baru, kini]);
}

/** Hanya Kepegawaian. Model hanya menerima konteks yang dibangun server dari pertanyaan terakhir. */
export async function tanyaAsistenAction(pesan: { role: "user" | "assistant"; content: string }[]) {
  const sesi = await requireRole("KEPEGAWAIAN");
  return jalankan(async () => {
    if (!aiAktif()) throw new GalatBisnis("Asisten AI belum dikonfigurasi.");
    const percakapan = masukan.parse(pesan);
    batasi(sesi.userId);
    const pesanAI: PesanAI[] = [{ role: "system", content: `${SYSTEM}

DAFTAR HALAMAN:
${daftarHalamanTeks()}` }, ...percakapan];
    // Model memanggil alat baca-saja (maks. PUTARAN kali), lalu menjawab dari hasilnya.
    for (let i = 0; i < PUTARAN; i++) {
      const m = await chatAI(pesanAI, ALAT);
      if (!m.tool_calls) {
        if (!m.content) throw new GalatBisnis("Server AI tidak memberi jawaban.");
        return { jawaban: m.content };
      }
      pesanAI.push({ role: "assistant", content: m.content, tool_calls: m.tool_calls });
      for (const c of m.tool_calls) pesanAI.push({ role: "tool", tool_call_id: c.id, content: await eksekusiAlat(c.function.name, c.function.arguments) });
    }
    // Terlalu banyak putaran: minta jawaban dari apa yang sudah terkumpul, tanpa alat.
    const akhir = await chatAI([...pesanAI, { role: "user", content: "Jawab sekarang dari data yang sudah kamu dapat." }]);
    if (!akhir.content) throw new GalatBisnis("Server AI tidak memberi jawaban.");
    return { jawaban: akhir.content };
  });
}

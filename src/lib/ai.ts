import "server-only";
import { GalatBisnis } from "@/lib/hasil";

export type PanggilanAlat = { id: string; type: "function"; function: { name: string; arguments: string } };
export type PesanAI =
  | { role: "system" | "user"; content: string }
  | { role: "assistant"; content: string | null; tool_calls?: PanggilanAlat[] }
  | { role: "tool"; tool_call_id: string; content: string };
export type DefAlat = { type: "function"; function: { name: string; description: string; parameters: unknown } };

// ponytail: satu klien untuk server yang kompatibel dengan OpenAI (/chat/completions); Gemini juga bisa lewat
// endpoint OpenAI-compatible miliknya dengan mengisi OPENAI_BASE_URL. Tambah klien native hanya bila perlu.
const konfig = () => ({
  base: process.env.OPENAI_BASE_URL?.replace(/\/+$/, ""),
  kunci: process.env.OPENAI_API_KEY,
  model: process.env.OPENAI_MODEL,
});

export function aiAktif() {
  const k = konfig();
  return !!(k.base && k.kunci && k.model);
}

/** Satu panggilan chat. Kunci hanya dibaca dari lingkungan server dan tidak pernah dikirim ke browser. */
export async function tanyaAI(pesan: PesanAI[]): Promise<string> {
  const m = await chatAI(pesan);
  if (!m.content) throw new GalatBisnis("Server AI tidak memberi jawaban.");
  return m.content;
}

/** Satu putaran chat, dengan alat (function calling) bila diberikan. Mengembalikan pesan asisten apa adanya. */
export async function chatAI(pesan: PesanAI[], alat?: DefAlat[]): Promise<{ content: string | null; tool_calls?: PanggilanAlat[] }> {
  const k = konfig();
  if (!k.base || !k.kunci || !k.model) throw new GalatBisnis("Asisten AI belum dikonfigurasi.");
  let res: Response;
  try {
    res = await fetch(`${k.base}/chat/completions`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${k.kunci}` },
      body: JSON.stringify({ model: k.model, messages: pesan, temperature: 0.2, max_tokens: 1200, ...(alat ? { tools: alat } : {}) }),
      signal: AbortSignal.timeout(45_000),
      cache: "no-store",
    });
  } catch {
    throw new GalatBisnis("Server AI tidak merespons. Coba lagi sebentar lagi.");
  }
  if (!res.ok) throw new GalatBisnis(`Server AI menolak permintaan (${res.status}).`);
  const json = (await res.json().catch(() => null)) as { choices?: { message?: { content?: string | null; tool_calls?: PanggilanAlat[] } }[] } | null;
  const m = json?.choices?.[0]?.message;
  if (!m) throw new GalatBisnis("Server AI tidak memberi jawaban.");
  return { content: m.content?.trim() || null, tool_calls: m.tool_calls?.length ? m.tool_calls : undefined };
}

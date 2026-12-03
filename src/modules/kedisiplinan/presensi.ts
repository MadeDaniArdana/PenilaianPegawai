import { z } from "zod";
import { GalatBisnis } from "@/lib/hasil";
import { barisPresensiSchema } from "./schema";

/**
 * Klien sistem presensi. Kontrak yang diharapkan (sesuaikan di sini bila endpoint-nya lain):
 *   GET {PRESENSI_API_URL}?mulai=YYYY-MM-DD&selesai=YYYY-MM-DD
 *   Header: Authorization: Bearer {PRESENSI_API_TOKEN} (opsional)
 *   Respons: JSON `[{ nik, hari_kerja, hadir_tepat_waktu, terlambat, tidak_hadir }]` atau `{ data: [...] }`
 */
export const presensiAktif = () => !!process.env.PRESENSI_API_URL;

const tgl = (d: Date) => d.toISOString().slice(0, 10);

export async function ambilPresensi(mulai: Date, selesai: Date) {
  const url = process.env.PRESENSI_API_URL;
  if (!url) throw new GalatBisnis("Endpoint presensi belum diatur (PRESENSI_API_URL).");
  const alamat = new URL(url);
  alamat.searchParams.set("mulai", tgl(mulai));
  alamat.searchParams.set("selesai", tgl(selesai));
  const token = process.env.PRESENSI_API_TOKEN;
  let res: Response;
  try {
    res = await fetch(alamat, {
      headers: { Accept: "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      signal: AbortSignal.timeout(30_000),
      cache: "no-store",
    });
  } catch {
    throw new GalatBisnis("Sistem presensi tidak dapat dihubungi.");
  }
  if (!res.ok) throw new GalatBisnis(`Sistem presensi menolak permintaan (HTTP ${res.status}).`);
  const json: unknown = await res.json().catch(() => null);
  const daftar = Array.isArray(json) ? json : (json as { data?: unknown } | null)?.data;
  const hasil = z.array(barisPresensiSchema).safeParse(daftar);
  if (!hasil.success) throw new GalatBisnis("Format respons sistem presensi tidak sesuai.");
  return hasil.data;
}

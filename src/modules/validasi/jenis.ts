import { organisasi } from "@/modules/organisasi/schema";
import { pelatihan } from "@/modules/pelatihan/schema";
import { pendidikan } from "@/modules/pendidikan/schema";
import { prestasi } from "@/modules/prestasi/schema";
import type { DefJenis } from "./tipe";

export const DAFTAR_JENIS: DefJenis[] = [pendidikan, pelatihan, prestasi, organisasi];

export const cariJenis = (slug: string) => DAFTAR_JENIS.find((d) => d.slug === slug);

export function defJenis(slug: string): DefJenis {
  const d = cariJenis(slug);
  if (!d) throw new Error(`Jenis rekam jejak tidak dikenal: ${slug}`);
  return d;
}

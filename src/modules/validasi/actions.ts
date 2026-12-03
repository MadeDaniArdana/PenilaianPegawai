"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { jalankan } from "@/lib/hasil";
import { requireRole } from "@/lib/rbac";
import { cariJenis } from "./jenis";
import { hapusRekam, putuskanRekam, simpanRekam, type Aktor } from "./service";

const uuid = z.uuid();
const slugSah = z.string().refine((s) => !!cariJenis(s));

/** Identitas aktor SELALU dari sesi. */
async function aktor(...peran: Aktor["peran"][]): Promise<Aktor> {
  const s = await requireRole(...peran);
  return { userId: s.userId, peran: s.peran, pegawaiId: s.pegawaiId };
}

async function selesai<T>(fn: () => Promise<T>) {
  const hasil = await jalankan(fn);
  if (hasil.ok) revalidatePath("/", "layout"); // lencana antrean dan daftar ikut segar
  return hasil;
}

export async function simpanRekamAction(slug: string, id: string | null, form: FormData) {
  const a = await aktor("KEPEGAWAIAN", "PEGAWAI");
  return selesai(() => {
    const def = cariJenis(slugSah.parse(slug))!;
    const berkas = form.get("berkas");
    const transkrip = form.get("berkasTranskrip");
    return simpanRekam(a, {
      slug: def.slug,
      id: id ? uuid.parse(id) : null,
      nilai: Object.fromEntries(def.isian.map((f) => [f.name, String(form.get(f.name) ?? "")])),
      aksi: z.enum(["simpan", "kirim", "terima"]).parse(form.get("aksi")),
      berkas: berkas instanceof File ? berkas : null,
      berkasTranskrip: transkrip instanceof File ? transkrip : null,
      peserta: z.array(uuid).max(500).parse(form.getAll("peserta")),
    });
  });
}

export async function hapusRekamAction(slug: string, id: string) {
  const a = await aktor("KEPEGAWAIAN", "PEGAWAI");
  return selesai(() => hapusRekam(a, slugSah.parse(slug), uuid.parse(id)));
}

export async function putuskanAction(slug: string, id: string, keputusan: string, catatan: string, versi: string) {
  const a = await aktor("KEPEGAWAIAN");
  return selesai(() =>
    putuskanRekam(
      a,
      slugSah.parse(slug),
      uuid.parse(id),
      z.enum(["terima", "tolak"]).parse(keputusan),
      z.string().parse(catatan),
      z.string().parse(versi),
    ),
  );
}

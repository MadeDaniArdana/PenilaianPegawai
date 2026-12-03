"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { jalankan } from "@/lib/hasil";
import { requireRole, requireSatpam } from "@/lib/rbac";
import { STATUS } from "@/modules/pegawai/schema";
import { BAGIAN_NILAI, kompetensiSatpamSchema, pendidikanSatpamSchema, satpamSchema, type SatpamInput } from "./schema";
import { hapusKompetensi, hapusPendidikan, hapusSatpam, putuskanSatpam, resetAkunSatpam, simpanKompetensi, simpanNilai, simpanPendidikan, tambahSatpam, ubahSatpam, ubahStatusSatpam } from "./service";

const uuid = z.uuid();

async function ubahData<T>(fn: (aktorId: string) => Promise<T>) {
  const sesi = await requireRole("KEPEGAWAIAN");
  const hasil = await jalankan(() => fn(sesi.userId));
  if (hasil.ok) revalidatePath("/satpam", "layout");
  return hasil;
}

export async function tambahSatpamAction(input: SatpamInput) {
  // Mengembalikan NIK dan sandi sementara akun satpam yang baru dibuat (hanya ditampilkan sekali).
  return ubahData(async (aktor) => {
    const { nik, sandi } = await tambahSatpam(satpamSchema.parse(input), aktor);
    return { nik, sandi };
  });
}

export async function ubahSatpamAction(id: string, input: SatpamInput) {
  return ubahData((aktor) => ubahSatpam(uuid.parse(id), satpamSchema.parse(input), aktor));
}

export async function ubahStatusSatpamAction(id: string, status: string) {
  return ubahData((aktor) => ubahStatusSatpam(uuid.parse(id), z.enum(STATUS).parse(status), aktor));
}

export async function hapusSatpamAction(id: string) {
  return ubahData((aktor) => hapusSatpam(uuid.parse(id), aktor));
}

export async function simpanPendidikanAction(satpamId: string, id: string | null, form: FormData) {
  return ubahData(async (aktor) => {
    const berkas = (nama: string) => {
      const f = form.get(nama);
      return f instanceof File ? f : null;
    };
    const data = pendidikanSatpamSchema.parse({
      jenjang: String(form.get("jenjang") ?? ""),
      jurusan: String(form.get("jurusan") ?? ""),
      institusi: String(form.get("institusi") ?? ""),
      tahunLulus: String(form.get("tahunLulus") ?? ""),
    });
    await simpanPendidikan(uuid.parse(satpamId), id ? uuid.parse(id) : null, data, { ijazah: berkas("ijazah"), transkrip: berkas("transkrip") }, aktor);
  });
}

export async function hapusPendidikanAction(id: string) {
  return ubahData((aktor) => hapusPendidikan(uuid.parse(id), aktor));
}

export async function simpanNilaiAction(satpamId: string, periodeId: string, bagian: string, nilai: Record<string, string>) {
  return ubahData((aktor) =>
    simpanNilai(uuid.parse(satpamId), uuid.parse(periodeId), z.enum(BAGIAN_NILAI).parse(bagian), nilai, aktor),
  );
}

export async function simpanKompetensiAction(satpamId: string, id: string | null, form: FormData) {
  return ubahData(async (aktor) => {
    const bukti = form.get("bukti");
    const data = kompetensiSatpamSchema.parse({ jenis: String(form.get("jenis") ?? ""), keterangan: String(form.get("keterangan") ?? "") });
    await simpanKompetensi(uuid.parse(satpamId), id ? uuid.parse(id) : null, data, bukti instanceof File ? bukti : null, aktor);
  });
}

export async function hapusKompetensiAction(id: string) {
  return ubahData((aktor) => hapusKompetensi(uuid.parse(id), aktor));
}

export async function resetAkunSatpamAction(id: string) {
  return ubahData((aktor) => resetAkunSatpam(uuid.parse(id), aktor));
}

export async function putuskanSatpamAction(jenis: string, id: string, keputusan: string, catatan: string) {
  return ubahData((aktor) =>
    putuskanSatpam(z.enum(["pendidikan", "kompetensi"]).parse(jenis), uuid.parse(id), z.enum(["terima", "tolak"]).parse(keputusan), z.string().parse(catatan), aktor),
  );
}

// ---------- Satpam menginput data sendiri: satpamId dari sesi, status MENUNGGU sampai divalidasi ----------

async function ubahDataSaya<T>(fn: (sesi: Awaited<ReturnType<typeof requireSatpam>>) => Promise<T>) {
  const sesi = await requireSatpam();
  const hasil = await jalankan(() => fn(sesi));
  if (hasil.ok) revalidatePath("/", "layout");
  return hasil;
}

const berkasForm = (form: FormData, nama: string) => {
  const f = form.get(nama);
  return f instanceof File ? f : null;
};

export async function simpanPendidikanSayaAction(id: string | null, form: FormData) {
  return ubahDataSaya(async (sesi) => {
    const data = pendidikanSatpamSchema.parse({
      jenjang: String(form.get("jenjang") ?? ""), jurusan: String(form.get("jurusan") ?? ""),
      institusi: String(form.get("institusi") ?? ""), tahunLulus: String(form.get("tahunLulus") ?? ""),
    });
    await simpanPendidikan(sesi.satpamId, id ? uuid.parse(id) : null, data, { ijazah: berkasForm(form, "ijazah"), transkrip: berkasForm(form, "transkrip") }, sesi.userId, "SATPAM");
  });
}

export async function hapusPendidikanSayaAction(id: string) {
  return ubahDataSaya((sesi) => hapusPendidikan(uuid.parse(id), sesi.userId, "SATPAM", sesi.satpamId));
}

export async function simpanKompetensiSayaAction(id: string | null, form: FormData) {
  return ubahDataSaya(async (sesi) => {
    const data = kompetensiSatpamSchema.parse({ jenis: String(form.get("jenis") ?? ""), keterangan: String(form.get("keterangan") ?? "") });
    await simpanKompetensi(sesi.satpamId, id ? uuid.parse(id) : null, data, berkasForm(form, "bukti"), sesi.userId, "SATPAM");
  });
}

export async function hapusKompetensiSayaAction(id: string) {
  return ubahDataSaya((sesi) => hapusKompetensi(uuid.parse(id), sesi.userId, "SATPAM", sesi.satpamId));
}

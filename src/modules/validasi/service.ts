// Alur Draf -> Menunggu -> Diterima/Ditolak untuk keempat jenis. Setiap perubahan status menulis
// RiwayatValidasi, notifikasi, dan AuditLog dalam transaksi yang sama dengan datanya.
import { catatAudit } from "@/lib/audit";
import { db, type Tx } from "@/lib/db";
import { GalatBisnis } from "@/lib/hasil";
import { hapusDariDisk, periksaBerkas, tulisBerkas } from "@/lib/storage";
import type { Peran, StatusValidasi } from "@/generated/prisma/enums";
import { delegasi, type Item } from "./delegasi";
import { defJenis } from "./jenis";
import { slotBukti, type DefJenis } from "./tipe";

export type Aktor = { userId: string; peran: Peran; pegawaiId: string | null };
export type Aksi = "simpan" | "kirim" | "terima";

const PESAN_TERKUNCI =
  "Data yang sudah divalidasi hanya dapat diubah Kepegawaian. Hubungi Kepegawaian bila ada kesalahan.";
const PESAN_BERUBAH = "Data ini baru saja diubah. Muat ulang halaman lalu periksa kembali.";

const admin = (a: Aktor) => a.peran === "KEPEGAWAIAN";

/** Pegawai selalu dibatasi ke pegawaiId dari sesi. */
function milik(aktor: Aktor) {
  if (admin(aktor)) return {};
  if (!aktor.pegawaiId) throw new GalatBisnis("Akun ini tidak terhubung ke data pegawai.");
  return { pegawaiId: aktor.pegawaiId };
}

async function ambil(tx: Tx, def: DefJenis, id: string, aktor: Aktor): Promise<Item> {
  const item = await delegasi(tx, def).findFirst({ where: { id, ...milik(aktor) } });
  if (!item) throw new GalatBisnis("Data tidak ditemukan.");
  return item;
}

function statusBaru(lama: StatusValidasi | null, aksi: Aksi): StatusValidasi {
  if (aksi === "terima") return "DITERIMA";
  if (aksi === "kirim") return lama === "DITERIMA" ? "DITERIMA" : "MENUNGGU";
  return lama ?? "DRAF";
}

/** Kolom jejak validasi yang mengikuti status. */
function jejak(status: StatusValidasi, aktorId: string, berubah: boolean) {
  if (!berubah) return {};
  const kosong = { divalidasiOlehId: null, divalidasiPada: null, catatanValidasi: null };
  if (status === "MENUNGGU") return { diajukanPada: new Date(), ...kosong };
  if (status === "DITERIMA") return { divalidasiOlehId: aktorId, divalidasiPada: new Date(), catatanValidasi: null };
  return kosong;
}

/** Notifikasi yang menunggu tindakan (pengajuan baru, ditolak) hilang begitu item berpindah status atau dihapus. */
function selesaikan(tx: Tx, def: DefJenis, id: string) {
  return tx.notifikasi.deleteMany({
    where: { tautan: { in: [`/validasi?jenis=${def.slug}&id=${id}`, `/rekam-jejak?tab=${def.slug}&id=${id}`] } },
  });
}

async function kabari(
  tx: Tx,
  def: DefJenis,
  item: Item,
  status: StatusValidasi,
  aktor: Aktor,
  catatan?: string,
) {
  await tx.riwayatValidasi.create({
    data: { jenisItem: def.jenis, itemId: item.id, status, catatan, validatorId: aktor.userId },
  });
  const label = def.label;

  if (!admin(aktor)) {
    if (status !== "MENUNGGU") return;
    const pegawai = await tx.pegawai.findUniqueOrThrow({ where: { id: item.pegawaiId } });
    const penerima = await tx.user.findMany({ where: { peran: "KEPEGAWAIAN", aktif: true }, select: { id: true } });
    await tx.notifikasi.createMany({
      data: penerima.map((u) => ({
        penerimaId: u.id,
        judul: `Pengajuan baru: ${label} dari ${pegawai.nama}`,
        tautan: `/validasi?jenis=${def.slug}&id=${item.id}`,
      })),
    });
    return;
  }

  const judul = {
    DRAF: null,
    MENUNGGU: `${label} ditambahkan Kepegawaian dan menunggu validasi.`,
    DITERIMA: `${label} Anda sudah divalidasi dan masuk penilaian.`,
    DITOLAK: `${label} Anda ditolak: ${catatan}. Perbaiki lalu kirim ulang.`,
  }[status];
  const user = await tx.user.findUnique({ where: { pegawaiId: item.pegawaiId }, select: { id: true } });
  if (judul && user) {
    await tx.notifikasi.create({ data: { penerimaId: user.id, judul, tautan: `/rekam-jejak?tab=${def.slug}&id=${item.id}` } });
  }
}

export type Permintaan = {
  slug: string;
  id: string | null;
  nilai: Record<string, string>;
  aksi: Aksi;
  berkas: File | null;
  berkasTranskrip?: File | null;
  /** Hanya dipakai Kepegawaian saat menambah; diabaikan untuk Pegawai. */
  peserta?: string[];
};

export async function simpanRekam(aktor: Aktor, p: Permintaan): Promise<{ ids: string[] }> {
  const def = defJenis(p.slug);
  if (p.aksi === "terima" && !admin(aktor)) throw new GalatBisnis("Hanya Kepegawaian yang dapat menerima.");
  const data = def.schema.parse(p.nilai);
  // Pilihan yang disembunyikan dari Pegawai juga ditolak di server.
  for (const f of admin(aktor) ? [] : def.isian) {
    if (f.opsiPegawai && !f.opsiPegawai.includes(String(data[f.name]))) {
      const pesan = `${f.label} tersebut tidak tersedia. Hubungi Kepegawaian.`;
      throw new GalatBisnis(pesan, { [f.name]: pesan });
    }
  }
  // Satu entri per berkas bukti (pendidikan: ijazah + transkrip; lainnya: satu bukti).
  const slot = slotBukti(def);
  const siap: Record<string, Awaited<ReturnType<typeof periksaBerkas>> | null> = {};
  for (const s of slot) {
    const f = s.field === "berkas" ? p.berkas : p.berkasTranskrip;
    try {
      siap[s.field] = f && f.size > 0 ? await periksaBerkas(f) : null;
    } catch (e) {
      if (e instanceof GalatBisnis && e.errors?.berkas && s.field !== "berkas") {
        throw new GalatBisnis(e.message, { [s.field]: e.errors.berkas });
      }
      throw e;
    }
  }

  // Daftar target: satu item yang diubah, atau satu item baru per peserta.
  let target: (Item | { pegawaiId: string })[];
  if (p.id) {
    const lama = await ambil(db, def, p.id, aktor);
    if (!admin(aktor) && lama.status === "DITERIMA") throw new GalatBisnis(PESAN_TERKUNCI);
    target = [lama];
  } else if (admin(aktor)) {
    const ids = [...new Set(p.peserta ?? [])];
    const ada = await db.pegawai.findMany({ where: { id: { in: ids }, dihapusPada: null }, select: { id: true } });
    if (ids.length === 0 || ada.length !== ids.length) {
      throw new GalatBisnis("Pilih minimal satu peserta.", { peserta: "Pilih minimal satu peserta." });
    }
    target = ids.map((pegawaiId) => ({ pegawaiId }));
  } else {
    target = [{ pegawaiId: milik(aktor).pegawaiId! }];
  }

  for (const t of target) {
    const lama = "id" in t ? t : null;
    const status = statusBaru(lama?.status ?? null, p.aksi);
    const butuhBukti = def.buktiWajib && (status === "MENUNGGU" || status === "DITERIMA");
    if (!butuhBukti) continue;
    for (const s of slot) {
      if (!siap[s.field] && !lama?.[s.kolom]) {
        const pesan = `${s.label} wajib dilampirkan sebelum dikirim untuk validasi.`;
        throw new GalatBisnis(pesan, { [s.field]: pesan });
      }
    }
  }

  // Berkas ditulis dulu (satu salinan per item), lalu dibersihkan bila transaksi gagal.
  const ditulis: Record<string, string[]> = {};
  const usang: string[] = [];
  try {
    for (const s of slot) {
      ditulis[s.field] = [];
      const b = siap[s.field];
      if (b) for (let i = 0; i < target.length; i++) ditulis[s.field].push(await tulisBerkas(b.isi));
    }

    const ids = await db.$transaction(async (tx) => {
      const hasil: string[] = [];
      for (const [i, t] of target.entries()) {
        const lama = "id" in t ? t : null;
        const status = statusBaru(lama?.status ?? null, p.aksi);
        const berubah = status !== lama?.status;

        const baru: Record<string, string> = {};
        for (const s of slot) {
          const b = siap[s.field];
          if (!b) continue;
          const rekam = await tx.berkas.create({
            data: {
              namaAsli: b.namaAsli,
              mime: b.mime,
              ukuran: b.ukuran,
              sha256: b.sha256,
              path: ditulis[s.field][i],
              diunggahOlehId: aktor.userId,
            },
          });
          baru[s.kolom] = rekam.id;
        }

        const isi = {
          ...data,
          ...baru,
          status,
          ...jejak(status, aktor.userId, berubah),
        };

        let item: Item;
        if (lama) {
          // Syarat status + updatedAt mencegah balapan dengan validasi yang berjalan bersamaan.
          const { count } = await delegasi(tx, def).updateMany({
            where: { id: lama.id, status: lama.status, updatedAt: lama.updatedAt },
            data: isi,
          });
          if (count !== 1) throw new GalatBisnis(PESAN_BERUBAH);
          item = await ambil(tx, def, lama.id, aktor);
          // Bukti item yang pernah Diterima disimpan sebagai jejak; selain itu dibuang.
          for (const s of slot) {
            const lamaId = lama[s.kolom] as string | null;
            if (baru[s.kolom] && lamaId && lama.status !== "DITERIMA") {
              usang.push((await tx.berkas.delete({ where: { id: lamaId } })).path);
            }
          }
        } else {
          item = await delegasi(tx, def).create({ data: { ...isi, pegawaiId: t.pegawaiId } });
        }

        await catatAudit(tx, {
          aktorId: aktor.userId,
          aksi: lama ? "REKAM_UBAH" : "REKAM_TAMBAH",
          entitas: def.slug,
          entitasId: item.id,
          sebelum: lama ?? undefined,
          sesudah: item,
        });
        if (berubah) {
          if (lama) await selesaikan(tx, def, item.id);
          await kabari(tx, def, item, status, aktor);
        }
        hasil.push(item.id);
      }
      return hasil;
    });

    await Promise.all(usang.map(hapusDariDisk));
    return { ids };
  } catch (e) {
    await Promise.all(Object.values(ditulis).flat().map(hapusDariDisk));
    throw e;
  }
}

export async function putuskanRekam(
  aktor: Aktor,
  slug: string,
  id: string,
  keputusan: "terima" | "tolak",
  catatan: string,
  /** updatedAt item yang DILIHAT validator, supaya tidak menerima isi yang diganti setelah dibuka. */
  versi: string,
) {
  const def = defJenis(slug);
  if (!admin(aktor)) throw new GalatBisnis("Hanya Kepegawaian yang dapat memvalidasi.");
  const alasan = catatan.trim().slice(0, 1000);
  if (keputusan === "tolak" && !alasan) {
    throw new GalatBisnis("Catatan alasan wajib diisi saat menolak.", { catatan: "Catatan wajib diisi." });
  }
  const status = keputusan === "terima" ? "DITERIMA" : "DITOLAK";

  await db.$transaction(async (tx) => {
    const lama = await ambil(tx, def, id, aktor);
    if (lama.status !== "MENUNGGU") throw new GalatBisnis("Item ini tidak sedang menunggu validasi.");
    if (lama.updatedAt.toISOString() !== versi) throw new GalatBisnis(PESAN_BERUBAH);
    const { count } = await delegasi(tx, def).updateMany({
      where: { id, status: "MENUNGGU", updatedAt: lama.updatedAt },
      data: {
        status,
        divalidasiOlehId: aktor.userId,
        divalidasiPada: new Date(),
        catatanValidasi: status === "DITOLAK" ? alasan : null,
      },
    });
    if (count !== 1) throw new GalatBisnis(PESAN_BERUBAH);
    const item = await ambil(tx, def, id, aktor);
    await catatAudit(tx, {
      aktorId: aktor.userId,
      aksi: keputusan === "terima" ? "VALIDASI_TERIMA" : "VALIDASI_TOLAK",
      entitas: def.slug,
      entitasId: id,
      sebelum: lama,
      sesudah: item,
    });
    await selesaikan(tx, def, id);
    await kabari(tx, def, item, status, aktor, alasan || undefined);
  });
}

/** Pegawai hanya boleh menghapus Draf miliknya; Kepegawaian boleh menghapus apa pun. */
export async function hapusRekam(aktor: Aktor, slug: string, id: string) {
  const def = defJenis(slug);
  const usang = await db.$transaction(async (tx) => {
    const lama = await ambil(tx, def, id, aktor);
    if (!admin(aktor) && lama.status !== "DRAF") {
      throw new GalatBisnis(lama.status === "DITERIMA" ? PESAN_TERKUNCI : "Hanya Draf yang dapat dihapus.");
    }
    const { count } = await delegasi(tx, def).deleteMany({ where: { id, status: lama.status } });
    if (count !== 1) throw new GalatBisnis(PESAN_BERUBAH);
    await catatAudit(tx, { aktorId: aktor.userId, aksi: "REKAM_HAPUS", entitas: def.slug, entitasId: id, sebelum: lama });
    await selesaikan(tx, def, id);
    if (lama.status === "DITERIMA") return [];
    const jalur: string[] = [];
    for (const s of slotBukti(def)) {
      const id = lama[s.kolom] as string | null;
      if (id) jalur.push((await tx.berkas.delete({ where: { id } })).path);
    }
    return jalur;
  });
  await Promise.all(usang.map(hapusDariDisk));
}

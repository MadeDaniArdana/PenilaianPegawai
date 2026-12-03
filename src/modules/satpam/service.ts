import { catatAudit } from "@/lib/audit";
import { db, type Tx } from "@/lib/db";
import { GalatBisnis } from "@/lib/hasil";
import { buatSandiAwal, hashSandi } from "@/lib/password";
import { hapusDariDisk, periksaBerkas, tulisBerkas } from "@/lib/storage";
import { hariIni } from "@/lib/tanggal";
import type { Peran, StatusPegawai } from "@/generated/prisma/enums";
import { nilaiSchema, type BagianNilai, type KompetensiSatpamData, type PendidikanSatpamData, type SatpamData } from "./schema";

const PESAN_TERKUNCI = "Data yang sudah divalidasi hanya dapat diubah Kepegawaian. Hubungi Kepegawaian bila ada kesalahan.";

async function ambil(id: string) {
  const s = await db.satpam.findFirst({ where: { id, dihapusPada: null } });
  if (!s) throw new GalatBisnis("Data satpam tidak ditemukan.");
  return s;
}

// ---------- Akun: dibuat otomatis seperti tendik (masuk dengan NIK, sandi sementara wajib diganti) ----------

/** NIK dipakai untuk login pegawai dan satpam, jadi tidak boleh kembar di antara keduanya. */
async function pastikanBebas(tx: Tx, nik: string, email: string, kecualiSatpamId?: string) {
  const errors: Record<string, string> = {};
  if (!kecualiSatpamId) {
    if (await tx.satpam.findUnique({ where: { nik } })) errors.nik = "NIK ini sudah dipakai satpam lain.";
    else if (await tx.pegawai.findUnique({ where: { nik } })) errors.nik = "NIK ini sudah dipakai pegawai.";
  }
  const u = await tx.user.findUnique({ where: { email } });
  if (u && u.satpamId !== kecualiSatpamId) errors.email = "Email ini sudah dipakai akun lain.";
  const pesan = Object.values(errors)[0];
  if (pesan) throw new GalatBisnis(pesan, errors);
}

async function pastikanUnitSesuai(tx: Tx, d: { tim: string; unitKerjaId?: string | null }) {
  if (!d.unitKerjaId) return;
  const u = await tx.unitKerjaSatpam.findUnique({ where: { id: d.unitKerjaId } });
  if (!u) throw new GalatBisnis("Unit kerja tidak ditemukan.", { unitKerjaId: "Unit kerja tidak ditemukan." });
  if (u.tim !== d.tim) throw new GalatBisnis("Unit kerja bukan milik tim ini.", { unitKerjaId: "Unit kerja bukan milik tim ini." });
}

/** Satpam baru + akunnya dalam satu transaksi. Sandi sementara hanya dikembalikan sekali. */
export async function tambahSatpam(d: SatpamData, aktorId: string) {
  const sandi = buatSandiAwal();
  const passwordHash = await hashSandi(sandi);
  return db.$transaction(async (tx) => {
    await pastikanBebas(tx, d.nik, d.email);
    await pastikanUnitSesuai(tx, d);
    const s = await tx.satpam.create({ data: { ...d, tanggalResign: d.status === "RESIGN" ? hariIni() : null } });
    await tx.user.create({ data: { email: d.email, passwordHash, peran: "SATPAM", satpamId: s.id, aktif: d.status === "AKTIF" } });
    await catatAudit(tx, { aktorId, aksi: "SATPAM_TAMBAH", entitas: "satpam", entitasId: s.id, sesudah: s });
    return { id: s.id, nik: s.nik, sandi };
  });
}

/** Reset oleh Kepegawaian. Satpam lama yang belum punya akun mendapat akun baru. */
export async function resetAkunSatpam(satpamId: string, aktorId: string) {
  const s = await ambil(satpamId);
  const sandi = buatSandiAwal();
  const passwordHash = await hashSandi(sandi);
  await db.$transaction(async (tx) => {
    const user = await tx.user.findUnique({ where: { satpamId } });
    if (user) {
      await tx.user.update({ where: { id: user.id }, data: { passwordHash, wajibGantiSandi: true } });
      await catatAudit(tx, { aktorId, aksi: "AKUN_RESET_SANDI", entitas: "pengguna", entitasId: user.id });
    } else {
      await pastikanBebas(tx, s.nik, s.email, satpamId);
      const baru = await tx.user.create({ data: { email: s.email, passwordHash, peran: "SATPAM", satpamId, aktif: s.status === "AKTIF" } });
      await catatAudit(tx, { aktorId, aksi: "AKUN_BUAT", entitas: "pengguna", entitasId: baru.id });
    }
  });
  return { nik: s.nik, sandi };
}

async function terapkanStatus(tx: Tx, id: string, lama: StatusPegawai, status: StatusPegawai, aktorId: string) {
  const tanggalResign = status === "RESIGN" ? hariIni() : null;
  await tx.satpam.update({ where: { id }, data: { status, tanggalResign } });
  await tx.user.updateMany({ where: { satpamId: id }, data: { aktif: status === "AKTIF" } });
  await catatAudit(tx, {
    aktorId,
    aksi: "SATPAM_UBAH_STATUS",
    entitas: "satpam",
    entitasId: id,
    sebelum: { status: lama },
    sesudah: { status, tanggalResign },
  });
}

/** NIK tidak pernah berubah. Email ikut diubah di akunnya. */
export async function ubahSatpam(id: string, d: SatpamData, aktorId: string) {
  const sebelum = await ambil(id);
  if (d.nik !== sebelum.nik) throw new GalatBisnis("NIK tidak dapat diubah.", { nik: "NIK tidak dapat diubah." });
  await db.$transaction(async (tx) => {
    if (d.email !== sebelum.email) await pastikanBebas(tx, d.nik, d.email, id);
    await pastikanUnitSesuai(tx, d);
    const sesudah = await tx.satpam.update({ where: { id }, data: { ...d, status: undefined } });
    if (d.email !== sebelum.email) await tx.user.updateMany({ where: { satpamId: id }, data: { email: d.email } });
    await catatAudit(tx, { aktorId, aksi: "SATPAM_UBAH", entitas: "satpam", entitasId: id, sebelum, sesudah });
    if (d.status !== sebelum.status) await terapkanStatus(tx, id, sebelum.status, d.status, aktorId);
  });
}

export async function ubahStatusSatpam(id: string, status: StatusPegawai, aktorId: string) {
  const s = await ambil(id);
  if (s.status !== status) await db.$transaction((tx) => terapkanStatus(tx, id, s.status, status, aktorId));
}

export async function hapusSatpam(id: string, aktorId: string) {
  const sebelum = await ambil(id);
  await db.$transaction(async (tx) => {
    const sesudah = await tx.satpam.update({ where: { id }, data: { dihapusPada: new Date() } });
    await tx.user.updateMany({ where: { satpamId: id }, data: { aktif: false } });
    await catatAudit(tx, { aktorId, aksi: "SATPAM_HAPUS", entitas: "satpam", entitasId: id, sebelum, sesudah });
  });
}

// ---------- Validasi: data dari satpam MENUNGGU sampai Kepegawaian menerima; data dari Kepegawaian langsung DITERIMA ----------

type Jenis = "pendidikan" | "kompetensi";
const LABEL_JENIS: Record<Jenis, string> = { pendidikan: "Pendidikan", kompetensi: "Kompetensi" };

/** Notifikasi yang menunggu tindakan hilang begitu data berpindah status atau dihapus. */
function selesaikan(tx: Tx, jenis: Jenis, id: string) {
  return tx.notifikasi.deleteMany({
    where: { tautan: { in: [`/satpam/validasi?jenis=${jenis}&id=${id}`, `/satpam-saya/${jenis}?id=${id}`] } },
  });
}

async function kabariKepegawaian(tx: Tx, jenis: Jenis, id: string, namaSatpam: string) {
  const penerima = await tx.user.findMany({ where: { peran: "KEPEGAWAIAN", aktif: true }, select: { id: true } });
  await tx.notifikasi.createMany({
    data: penerima.map((u) => ({
      penerimaId: u.id,
      judul: `Pengajuan baru: ${LABEL_JENIS[jenis]} satpam dari ${namaSatpam}`,
      tautan: `/satpam/validasi?jenis=${jenis}&id=${id}`,
    })),
  });
}

/** Status baru bagi data yang disimpan: satpam selalu mengajukan ulang; Kepegawaian langsung menerima data baru. */
function statusSimpan(peran: Peran, aktorId: string, lama: { status: string; diajukanPada: Date | null } | null) {
  if (peran === "SATPAM") {
    if (lama?.status === "DITERIMA") throw new GalatBisnis(PESAN_TERKUNCI);
    return { status: "MENUNGGU" as const, diajukanPada: new Date(), divalidasiOlehId: null, divalidasiPada: null, catatanValidasi: null };
  }
  if (lama) return {};
  return { status: "DITERIMA" as const, diajukanPada: null, divalidasiOlehId: aktorId, divalidasiPada: new Date(), catatanValidasi: null };
}

// ---------- Pendidikan: ijazah dan transkrip wajib, seperti pendidikan pegawai ----------

type Unggahan = { ijazah: File | null; transkrip: File | null };

export async function simpanPendidikan(satpamId: string, id: string | null, d: PendidikanSatpamData, u: Unggahan, aktorId: string, peran: Peran = "KEPEGAWAIAN") {
  const satpam = await ambil(satpamId);
  const lama = id ? await db.pendidikanSatpam.findFirst({ where: { id, satpamId } }) : null;
  if (id && !lama) throw new GalatBisnis("Data pendidikan tidak ditemukan.");
  const status = statusSimpan(peran, aktorId, lama);

  const siap = {
    ijazah: u.ijazah && u.ijazah.size > 0 ? await periksaBerkas(u.ijazah) : null,
    transkrip: u.transkrip && u.transkrip.size > 0 ? await periksaBerkas(u.transkrip) : null,
  };
  if (!siap.ijazah && !lama?.ijazahId) throw new GalatBisnis("Ijazah wajib dilampirkan.", { ijazah: "Ijazah wajib dilampirkan." });
  if (!siap.transkrip && !lama?.transkripId) throw new GalatBisnis("Transkrip wajib dilampirkan.", { transkrip: "Transkrip wajib dilampirkan." });

  const ditulis: string[] = [];
  const usang: string[] = [];
  try {
    const hasil = await db.$transaction(async (tx) => {
      const baru: { ijazahId?: string; transkripId?: string } = {};
      for (const [kunci, kolom] of [["ijazah", "ijazahId"], ["transkrip", "transkripId"]] as const) {
        const b = siap[kunci];
        if (!b) continue;
        const path = await tulisBerkas(b.isi);
        ditulis.push(path);
        const rekam = await tx.berkas.create({
          data: { namaAsli: b.namaAsli, mime: b.mime, ukuran: b.ukuran, sha256: b.sha256, path, diunggahOlehId: aktorId },
        });
        baru[kolom] = rekam.id;
        const lamaId = lama?.[kolom];
        if (lamaId) usang.push((await tx.berkas.delete({ where: { id: lamaId } })).path);
      }
      const data = { ...d, ...baru, ...status };
      const item = lama
        ? await tx.pendidikanSatpam.update({ where: { id: lama.id }, data })
        : await tx.pendidikanSatpam.create({ data: { ...data, satpamId } });
      await catatAudit(tx, {
        aktorId,
        aksi: lama ? "SATPAM_PENDIDIKAN_UBAH" : "SATPAM_PENDIDIKAN_TAMBAH",
        entitas: "pendidikan_satpam",
        entitasId: item.id,
        sebelum: lama ?? undefined,
        sesudah: item,
      });
      if (peran === "SATPAM") {
        await selesaikan(tx, "pendidikan", item.id);
        await kabariKepegawaian(tx, "pendidikan", item.id, satpam.nama);
      }
      return item;
    });
    await Promise.all(usang.map(hapusDariDisk));
    return hasil;
  } catch (e) {
    await Promise.all(ditulis.map(hapusDariDisk));
    throw e;
  }
}

export async function hapusPendidikan(id: string, aktorId: string, peran: Peran = "KEPEGAWAIAN", satpamId?: string) {
  const lama = await db.pendidikanSatpam.findFirst({ where: { id, ...(peran === "SATPAM" ? { satpamId } : {}) } });
  if (!lama) throw new GalatBisnis("Data pendidikan tidak ditemukan.");
  if (peran === "SATPAM" && lama.status === "DITERIMA") throw new GalatBisnis(PESAN_TERKUNCI);
  const jalur = await db.$transaction(async (tx) => {
    await tx.pendidikanSatpam.delete({ where: { id } });
    await catatAudit(tx, { aktorId, aksi: "SATPAM_PENDIDIKAN_HAPUS", entitas: "pendidikan_satpam", entitasId: id, sebelum: lama });
    await selesaikan(tx, "pendidikan", id);
    const path: string[] = [];
    for (const b of [lama.ijazahId, lama.transkripId]) if (b) path.push((await tx.berkas.delete({ where: { id: b } })).path);
    return path;
  });
  await Promise.all(jalur.map(hapusDariDisk));
}

// ---------- Rekam jejak kompetensi: bukti opsional. Tes Fisik hanya diinput Kepegawaian ----------

export async function simpanKompetensi(satpamId: string, id: string | null, d: KompetensiSatpamData, bukti: File | null, aktorId: string, peran: Peran = "KEPEGAWAIAN") {
  const satpam = await ambil(satpamId);
  if (peran === "SATPAM" && d.jenis === "TES_FISIK") {
    throw new GalatBisnis("Tes Fisik diinput oleh Kepegawaian.", { jenis: "Tes Fisik diinput oleh Kepegawaian." });
  }
  const lama = id ? await db.kompetensiSatpam.findFirst({ where: { id, satpamId } }) : null;
  if (id && !lama) throw new GalatBisnis("Data kompetensi tidak ditemukan.");
  const status = statusSimpan(peran, aktorId, lama);
  const siap = bukti && bukti.size > 0 ? await periksaBerkas(bukti) : null;

  let ditulis: string | null = null;
  let usang: string | null = null;
  try {
    const hasil = await db.$transaction(async (tx) => {
      let buktiId: string | undefined;
      if (siap) {
        ditulis = await tulisBerkas(siap.isi);
        const rekam = await tx.berkas.create({
          data: { namaAsli: siap.namaAsli, mime: siap.mime, ukuran: siap.ukuran, sha256: siap.sha256, path: ditulis, diunggahOlehId: aktorId },
        });
        buktiId = rekam.id;
        if (lama?.buktiId) usang = (await tx.berkas.delete({ where: { id: lama.buktiId } })).path;
      }
      const data = { ...d, ...(buktiId ? { buktiId } : {}), ...status };
      const item = lama
        ? await tx.kompetensiSatpam.update({ where: { id: lama.id }, data })
        : await tx.kompetensiSatpam.create({ data: { ...data, satpamId } });
      await catatAudit(tx, {
        aktorId,
        aksi: lama ? "SATPAM_KOMPETENSI_UBAH" : "SATPAM_KOMPETENSI_TAMBAH",
        entitas: "kompetensi_satpam",
        entitasId: item.id,
        sebelum: lama ?? undefined,
        sesudah: item,
      });
      if (peran === "SATPAM") {
        await selesaikan(tx, "kompetensi", item.id);
        await kabariKepegawaian(tx, "kompetensi", item.id, satpam.nama);
      }
      return item;
    });
    if (usang) await hapusDariDisk(usang);
    return hasil;
  } catch (e) {
    if (ditulis) await hapusDariDisk(ditulis);
    throw e;
  }
}

export async function hapusKompetensi(id: string, aktorId: string, peran: Peran = "KEPEGAWAIAN", satpamId?: string) {
  const lama = await db.kompetensiSatpam.findFirst({ where: { id, ...(peran === "SATPAM" ? { satpamId } : {}) } });
  if (!lama) throw new GalatBisnis("Data kompetensi tidak ditemukan.");
  if (peran === "SATPAM" && (lama.status === "DITERIMA" || lama.jenis === "TES_FISIK")) throw new GalatBisnis(PESAN_TERKUNCI);
  const jalur = await db.$transaction(async (tx) => {
    await tx.kompetensiSatpam.delete({ where: { id } });
    await catatAudit(tx, { aktorId, aksi: "SATPAM_KOMPETENSI_HAPUS", entitas: "kompetensi_satpam", entitasId: id, sebelum: lama });
    await selesaikan(tx, "kompetensi", id);
    return lama.buktiId ? (await tx.berkas.delete({ where: { id: lama.buktiId } })).path : null;
  });
  if (jalur) await hapusDariDisk(jalur);
}

/** Kepegawaian menerima atau menolak pengajuan satpam. Menolak wajib bercatatan. */
export async function putuskanSatpam(jenis: Jenis, id: string, keputusan: "terima" | "tolak", catatan: string, aktorId: string) {
  const alasan = catatan.trim().slice(0, 1000);
  if (keputusan === "tolak" && !alasan) throw new GalatBisnis("Catatan alasan wajib diisi saat menolak.", { catatan: "Catatan wajib diisi." });
  const status = keputusan === "terima" ? ("DITERIMA" as const) : ("DITOLAK" as const);
  const data = { status, divalidasiOlehId: aktorId, divalidasiPada: new Date(), catatanValidasi: status === "DITOLAK" ? alasan : null };

  await db.$transaction(async (tx) => {
    const lama =
      jenis === "pendidikan"
        ? await tx.pendidikanSatpam.findUnique({ where: { id }, include: { satpam: true } })
        : await tx.kompetensiSatpam.findUnique({ where: { id }, include: { satpam: true } });
    if (!lama) throw new GalatBisnis("Data tidak ditemukan.");
    if (lama.status !== "MENUNGGU") throw new GalatBisnis("Data ini tidak sedang menunggu validasi.");
    const sesudah =
      jenis === "pendidikan"
        ? await tx.pendidikanSatpam.update({ where: { id }, data })
        : await tx.kompetensiSatpam.update({ where: { id }, data });
    await catatAudit(tx, {
      aktorId,
      aksi: keputusan === "terima" ? "SATPAM_VALIDASI_TERIMA" : "SATPAM_VALIDASI_TOLAK",
      entitas: jenis === "pendidikan" ? "pendidikan_satpam" : "kompetensi_satpam",
      entitasId: id,
      sebelum: lama,
      sesudah,
    });
    await selesaikan(tx, jenis, id);
    const akun = await tx.user.findUnique({ where: { satpamId: lama.satpamId }, select: { id: true } });
    if (akun) {
      await tx.notifikasi.create({
        data: {
          penerimaId: akun.id,
          judul:
            status === "DITERIMA"
              ? `${LABEL_JENIS[jenis]} Anda sudah divalidasi.`
              : `${LABEL_JENIS[jenis]} Anda ditolak: ${alasan}. Perbaiki lalu kirim ulang.`,
          tautan: `/satpam-saya/${jenis}?id=${id}`,
        },
      });
    }
  });
}

// ---------- Nilai per periode (diinput Kepegawaian) ----------

export async function simpanNilai(satpamId: string, periodeId: string, bagian: BagianNilai, mentah: Record<string, string>, aktorId: string) {
  await ambil(satpamId);
  const periode = await db.periode.findUnique({ where: { id: periodeId } });
  if (!periode) throw new GalatBisnis("Periode tidak ditemukan.");
  if (periode.semester === "GANJIL_GENAP") {
    throw new GalatBisnis("Nilai diinput per semester (Ganjil atau Genap), bukan di periode Ganjil/Genap.");
  }
  const data = nilaiSchema[bagian].parse(mentah);
  await db.$transaction(async (tx) => {
    const kunci = { satpamId_periodeId: { satpamId, periodeId } };
    const sebelum = await tx.nilaiSatpam.findUnique({ where: kunci });
    const sesudah = await tx.nilaiSatpam.upsert({
      where: kunci,
      create: { satpamId, periodeId, diinputOlehId: aktorId, ...data },
      update: { diinputOlehId: aktorId, ...data },
    });
    await catatAudit(tx, {
      aktorId,
      aksi: "SATPAM_NILAI_SIMPAN",
      entitas: "nilai_satpam",
      entitasId: sesudah.id,
      sebelum: sebelum ?? undefined,
      sesudah: { bagian, ...data },
    });
  });
}

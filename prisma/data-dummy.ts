// Data contoh untuk pengujian: nilai kinerja semua pegawai aktif di tiap periode semester, serta rekam jejak
// (pendidikan, pelatihan, prestasi, organisasi) yang bervariasi. Idempoten: pegawai yang sudah punya rekam jejak
// "Dummy" dilewati, dan nilai kinerja yang sudah ada tidak ditimpa. Hanya untuk database pengembangan.
//   npm run db:dummy            isi data contoh
//   npm run db:dummy -- --hapus  hapus rekam jejak "Dummy" (nilai kinerja yang dibuat tidak ikut dihapus)
import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";

// Pengaman: data palsu tidak boleh masuk database produksi. Hanya database di komputer ini yang diizinkan,
// kecuali sengaja dibuka dengan IZINKAN_DATA_DUMMY=ya (mis. server uji bersama).
const alamat = new URL(process.env.DATABASE_URL ?? "postgresql://x@tidak-diisi/x");
const lokal = ["localhost", "127.0.0.1", "[::1]"].includes(alamat.hostname);
if (process.env.NODE_ENV === "production" || (!lokal && process.env.IZINKAN_DATA_DUMMY !== "ya")) {
  console.error(
    `Ditolak: data contoh hanya untuk database pengembangan di komputer ini (host sekarang: ${alamat.hostname}). ` +
      "Bila memang server uji, jalankan dengan IZINKAN_DATA_DUMMY=ya.",
  );
  process.exit(1);
}

const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });

/** Angka tetap dari teks, supaya data contoh sama tiap dijalankan. */
function acak(teks: string) {
  let h = 2166136261;
  for (const c of teks) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 2 ** 32;
  };
}
const pilih = <T,>(r: () => number, daftar: readonly T[]) => daftar[Math.floor(r() * daftar.length)];
const antara = (r: () => number, a: number, b: number) => a + r() * (b - a);
const tanggal = (r: () => number, dari: string, sampai: string) =>
  new Date(Date.parse(dari) + r() * (Date.parse(sampai) - Date.parse(dari)));

const LEVEL = ["LOKAL", "LOKAL", "REGIONAL", "NASIONAL", "INTERNASIONAL"] as const;
const PERAN = ["ANGGOTA", "ANGGOTA", "ANGGOTA", "SEKRETARIS", "BENDAHARA", "KOORDINATOR", "WAKIL", "KETUA"] as const;
const KATEGORI = ["INTERNAL", "EKSTERNAL", "EKSTERNAL", "SERTIFIKASI_KOMPETENSI"] as const;
const JENJANG = ["D3", "S1", "S1", "S1", "S2"] as const;

async function hapusRekamJejak() {
  const dummy = { startsWith: "Dummy" };
  const [a, b, c, d] = await Promise.all([
    db.pelatihan.deleteMany({ where: { nama: dummy } }),
    db.prestasi.deleteMany({ where: { nama: dummy } }),
    db.organisasi.deleteMany({ where: { nama: dummy } }),
    db.pendidikan.deleteMany({ where: { jurusan: dummy } }),
  ]);
  console.log(`Dihapus: ${a.count + b.count + c.count + d.count} rekam jejak contoh.`);
}

async function main() {
  if (process.argv.includes("--hapus")) return hapusRekamJejak();
  const admin = await db.user.findFirstOrThrow({ where: { peran: "KEPEGAWAIAN" }, select: { id: true } });
  const pegawai = await db.pegawai.findMany({ where: { status: "AKTIF", dihapusPada: null }, orderBy: { nik: "asc" } });
  const periode = await db.periode.findMany({ where: { semester: { in: ["GANJIL", "GENAP"] } } });

  // Nilai kinerja: rata-rata sedikit berbeda tiap pegawai dan tiap semester agar peringkat bervariasi.
  let kinerja = 0;
  for (const p of pegawai) {
    const dasar = antara(acak(p.nik), 55, 95);
    for (const per of periode) {
      const r = acak(`${p.nik}-${per.id}`);
      const lembar = (n: number) => Math.round(Math.min(100, Math.max(40, n)) * 100) / 100;
      const { count } = await db.kinerja.createMany({
        data: [{
          pegawaiId: p.id, periodeId: per.id, diinputOlehId: admin.id,
          ketercapaianProgja: lembar(dasar + antara(r, -8, 8)), kuesioner: lembar(dasar + antara(r, -8, 8)),
        }],
        skipDuplicates: true,
      });
      kinerja += count;
    }
  }

  // Rekam jejak. Tanggal sampai hari ini; sebagian jatuh setelah semester lama, jadi nilai antar periode berbeda.
  const hari = new Date().toISOString().slice(0, 10);
  const diterima = { status: "DITERIMA" as const, diajukanPada: new Date(), divalidasiOlehId: admin.id, divalidasiPada: new Date() };
  let item = 0;
  for (const [i, p] of pegawai.entries()) {
    const sudah = await Promise.all([
      db.pelatihan.count({ where: { pegawaiId: p.id, nama: { startsWith: "Dummy" } } }),
      db.prestasi.count({ where: { pegawaiId: p.id, nama: { startsWith: "Dummy" } } }),
      db.organisasi.count({ where: { pegawaiId: p.id, nama: { startsWith: "Dummy" } } }),
      db.pendidikan.count({ where: { pegawaiId: p.id, jurusan: { startsWith: "Dummy" } } }),
    ]);
    if (sudah.some(Boolean)) continue;
    const r = acak(`rekam-${p.nik}`);
    if (!(await db.pendidikan.count({ where: { pegawaiId: p.id } }))) {
      await db.pendidikan.create({
        data: { pegawaiId: p.id, jenjang: pilih(r, JENJANG), jurusan: "Dummy Informatika", institusi: "Universitas Contoh", tahunLulus: 2008 + Math.floor(r() * 14), ...diterima },
      });
      item++;
    }
    const nPelatihan = Math.floor(r() * 4);
    for (let k = 0; k < nPelatihan; k++) {
      await db.pelatihan.create({
        data: {
          pegawaiId: p.id, kategori: pilih(r, KATEGORI), nama: `Dummy Pelatihan ${k + 1}`, jenis: "Pelayanan Prima", lembaga: "LLDIKTI",
          level: pilih(r, LEVEL), tanggalMulai: tanggal(r, "2024-03-01", hari),
          // Beberapa menunggu validasi, untuk menguji antrean Validasi.
          ...(i % 9 === 0 && k === 0 ? { status: "MENUNGGU", diajukanPada: new Date() } : diterima),
        },
      });
      item++;
    }
    if (r() < 0.35) {
      await db.prestasi.create({
        data: { pegawaiId: p.id, nama: "Dummy Lomba", level: pilih(r, LEVEL), hasil: r() < 0.5 ? "JUARA" : "PESERTA", tahun: 2024 + Math.floor(r() * 3), ...diterima },
      });
      item++;
    }
    for (let k = Math.floor(r() * 3); k > 0; k--) {
      await db.organisasi.create({
        data: { pegawaiId: p.id, nama: `Dummy Kepanitiaan ${k}`, peran: pilih(r, PERAN), tahun: 2024 + Math.floor(r() * 3), ...diterima },
      });
      item++;
    }
  }
  // Satpam contoh (NIK "SPM-..."): 12 orang di empat tim, beserta nilai tiap periode semester.
  let satpamBaru = 0;
  const TIM = ["TIM_A", "TIM_B", "TIM_C", "TIM_D"] as const;
  const SABUK = ["PUTIH", "KUNING", "HIJAU", "BIRU", "COKLAT", "HITAM"] as const;
  for (let i = 0; i < 12; i++) {
    const nik = `SPM-${String(i + 1).padStart(3, "0")}`;
    const r = acak(`satpam-${nik}`);
    const s = await db.satpam.upsert({
      where: { nik },
      update: {},
      create: {
        nik, nama: `Satpam Contoh ${i + 1}`, jabatan: i % 4 === 0 ? "PJ_WILAYAH" : "ANGGOTA", tim: TIM[i % 4],
        mulaiKerja: tanggal(r, "2015-01-01", "2024-06-30"), email: `satpam${i + 1}@contoh.test`, telepon: `0812000000${String(i).padStart(2, "0")}`,
      },
    });
    // Tempatkan di salah satu unit kerja satpam milik timnya (bila belum).
    if (!s.unitKerjaId) {
      const unit = await db.unitKerjaSatpam.findMany({ where: { tim: s.tim }, orderBy: { nama: "asc" } });
      if (unit.length) await db.satpam.update({ where: { id: s.id }, data: { unitKerjaId: unit[i % unit.length].id } });
    }
    if (!(await db.pendidikanSatpam.count({ where: { satpamId: s.id } }))) {
      await db.pendidikanSatpam.create({ data: { satpamId: s.id, jenjang: pilih(r, ["SMA", "SMA", "D3", "S1"] as const), jurusan: "Dummy Umum", institusi: "Sekolah Contoh", tahunLulus: 2005 + Math.floor(r() * 15) } });
    }
    // Rekam jejak kompetensi contoh (tanpa bukti): hanya sekali per satpam.
    if (!(await db.kompetensiSatpam.count({ where: { satpamId: s.id } }))) {
      const contoh = [
        ["DRIVER", "Dummy: SIM C, bisa mengemudi mobil"], ["AZAN", "Dummy: bertugas sebagai muazin"],
        ["KELISTRIKAN", "Dummy: memahami instalasi listrik dasar"], ["BELA_DIRI", "Dummy: karate"],
      ] as const;
      for (const [jenis, keterangan] of contoh) if (r() < 0.5) await db.kompetensiSatpam.create({ data: { satpamId: s.id, jenis, keterangan } });
    }
    for (const per of periode) {
      const q = acak(`${nik}-${per.id}`);
      const baik = (t: number) => Math.round(t * 100) / 100;
      const { count } = await db.nilaiSatpam.createMany({
        data: [{
          satpamId: s.id, periodeId: per.id, diinputOlehId: admin.id,
          lari20m: baik(antara(q, 3.2, 5)), wallSit: Math.round(antara(q, 90, 180)), illinois: baik(antara(q, 14, 18)),
          pushUp: Math.round(antara(q, 25, 60)), sitUp: Math.round(antara(q, 20, 45)), bleep: baik(antara(q, 30, 55)),
          sabuk: pilih(q, SABUK), sertifikatKarate: q() < 0.6, driver: q() < 0.5, adzan: q() < 0.4, kelistrikan: q() < 0.3,
        }],
        skipDuplicates: true,
      });
      satpamBaru += count;
      // Kinerja dan kedisiplinan satpam (tidak menimpa yang sudah ada).
      const dasar = antara(acak(`kinerja-${nik}`), 60, 95);
      const lembar = (n: number) => Math.round(Math.min(100, Math.max(40, n)) * 100) / 100;
      await db.kinerjaSatpam.createMany({
        data: [{ satpamId: s.id, periodeId: per.id, diinputOlehId: admin.id, ketercapaianProgja: lembar(dasar + antara(q, -8, 8)), kuesioner: lembar(dasar + antara(q, -8, 8)) }],
        skipDuplicates: true,
      });
      const hariKerja = 20 + Math.floor(q() * 6);
      const tepat = Math.max(0, hariKerja - Math.floor(antara(q, 0, 6)));
      await db.kedisiplinanSatpam.createMany({
        data: [{ satpamId: s.id, periodeId: per.id, hariKerja, hadirTepatWaktu: tepat, terlambat: hariKerja - tepat, tidakHadir: 0 }],
        skipDuplicates: true,
      });
    }
  }

  console.log(`Data contoh: ${kinerja} nilai kinerja baru, ${item} rekam jejak baru, untuk ${pegawai.length} pegawai aktif; ${satpamBaru} nilai satpam baru (12 satpam contoh).`);
}

main().finally(() => db.$disconnect());

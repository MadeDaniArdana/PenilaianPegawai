// Susunan seperti lembar "REKAM JEJAK PEGAWAI": satu baris per pegawai aktif, tiap sel daftar bernomor.
// Dipakai halaman dan ekspor. Hanya item DITERIMA. Pelatihan menurut level saja (tanpa wajib/pilihan).
import { db } from "@/lib/db";
import { jabatanLengkap } from "@/lib/jabatan";
import { defJenis } from "@/modules/validasi/jenis";
import { LABEL_LEVEL } from "@/modules/validasi/tipe";

const LEVEL = Object.entries(LABEL_LEVEL);

export const KOLOM_REKAM_JEJAK: { label: string; lebar: number; grup?: string }[] = [
  { label: "No", lebar: 3 },
  { label: "Nama Tendik", lebar: 14 },
  { label: "Jabatan", lebar: 12 },
  { label: "Jurusan", lebar: 12, grup: "Pendidikan" },
  { label: "Asal Sekolah/Perguruan Tinggi", lebar: 13, grup: "Pendidikan" },
  ...LEVEL.map(([, label]) => ({ label, lebar: 11, grup: "Pelatihan" })),
  { label: "Skema", lebar: 14, grup: "Sertifikasi Profesi" },
  { label: "Jenis Sertifikasi", lebar: 8, grup: "Sertifikasi Profesi" },
  { label: "Lembaga", lebar: 8, grup: "Sertifikasi Profesi" },
  { label: "Level", lebar: 8, grup: "Sertifikasi Profesi" },
  ...LEVEL.map(([, label]) => ({ label, lebar: 10, grup: "Prestasi" })),
  { label: "Organisasi / Kepanitiaan", lebar: 15 },
];

const daftar = (isi: string[]) => (isi.length ? isi.map((t, i) => `${i + 1}. ${t}`).join("\n") : "-");

export async function barisRekamJejak({ q, unit }: { q?: string; unit?: string }) {
  const diterima = { where: { status: "DITERIMA" as const } };
  const rows = await db.pegawai.findMany({
    where: {
      status: "AKTIF",
      dihapusPada: null,
      unitKerjaId: unit,
      nama: q ? { contains: q, mode: "insensitive" } : undefined,
    },
    include: {
      unitKerja: true,
      pendidikan: { ...diterima, orderBy: [{ tahunLulus: "asc" }, { id: "asc" }] },
      pelatihan: { ...diterima, orderBy: [{ tanggalMulai: "asc" }, { id: "asc" }] },
      prestasi: { ...diterima, orderBy: [{ tahun: "asc" }, { id: "asc" }] },
      organisasi: { ...diterima, orderBy: [{ tahun: "asc" }, { id: "asc" }] },
    },
    orderBy: [{ nama: "asc" }, { id: "asc" }],
  });
  const opsi = (slug: string, nama: string) => defJenis(slug).isian.find((i) => i.name === nama)!.opsi!;
  const jenjang = opsi("pendidikan", "jenjang");
  const hasil = opsi("prestasi", "hasil");
  const peran = opsi("organisasi", "peran");

  // Tanpa nomor: halaman dan ekspor menomori sendiri.
  return rows.map((p) => {
    const sertifikasi = p.pelatihan.filter((x) => x.kategori === "SERTIFIKASI_KOMPETENSI");
    const latih = p.pelatihan.filter((x) => x.kategori !== "SERTIFIKASI_KOMPETENSI");
    const isi = [
      p.nama,
      jabatanLengkap(p.jabatan, p.unitKerja.nama),
      daftar(p.pendidikan.map((x) => `${jenjang[x.jenjang]} ${x.jurusan}`)),
      daftar(p.pendidikan.map((x) => x.institusi)),
      ...LEVEL.map(([level]) =>
        daftar(latih.filter((x) => x.level === level).map((x) => `${x.nama} (${x.tanggalMulai.getUTCFullYear()})`)),
      ),
      daftar(sertifikasi.map((x) => `${x.nama} (${x.tanggalMulai.getUTCFullYear()})`)),
      daftar(sertifikasi.map((x) => x.jenis)),
      daftar(sertifikasi.map((x) => x.lembaga)),
      daftar(sertifikasi.map((x) => LABEL_LEVEL[x.level])),
      ...LEVEL.map(([level]) =>
        daftar(p.prestasi.filter((x) => x.level === level).map((x) => `${x.nama} (${hasil[x.hasil]}, ${x.tahun})`)),
      ),
      daftar(p.organisasi.map((x) => `${x.nama} (${peran[x.peran]}, ${x.tahun})`)),
    ];
    return { unit: p.unitKerja.nama, isi };
  });
}

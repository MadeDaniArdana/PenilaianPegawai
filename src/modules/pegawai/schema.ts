import { z } from "zod";
import { tanggal, teks } from "@/lib/zod";

export const KETERANGAN = ["KONTRAK", "TETAP", "MAGANG"] as const;
export const LABEL_KETERANGAN: Record<(typeof KETERANGAN)[number], string> = { KONTRAK: "Kontrak", TETAP: "Tetap", MAGANG: "Magang" };

export const STATUS = ["AKTIF", "NONAKTIF", "RESIGN"] as const;
export const LABEL_STATUS: Record<(typeof STATUS)[number], string> = {
  AKTIF: "Aktif",
  NONAKTIF: "Nonaktif",
  RESIGN: "Resign",
};

const nomor = (label: string) =>
  teks(label, 30).regex(/^[0-9A-Za-z.\-/]+$/, `${label} hanya boleh berisi huruf, angka, titik, garis, atau garis miring.`);

export const pegawaiSchema = z.object({
  nik: nomor("NIK"),
  nitk: z.union([z.string().trim().length(0).transform(() => null), nomor("NITK")]),
  nama: teks("Nama"),
  jabatan: teks("Jabatan"),
  unitKerjaId: z.uuid("Unit kerja wajib dipilih."),
  // Opsional; dipakai untuk kolom Usia. Kosong = tidak diketahui.
  tanggalLahir: z
    .union([z.string().trim().length(0).transform(() => null), tanggal("Tanggal lahir")])
    .optional()
    .transform((v) => v ?? null),
  mulaiKerja: tanggal("Mulai kerja"),
  email: z.string().trim().min(1, "Email wajib diisi.").toLowerCase().pipe(z.email("Email tidak valid.")),
  telepon: z.union([
    z.string().trim().length(0).transform(() => null),
    z.string().trim().max(20, "No Telp maksimal 20 karakter.").regex(/^\+?[0-9][0-9 \-]*$/, "No Telp hanya boleh berisi angka, spasi, dan tanda hubung."),
  ]),
  keterangan: z.enum(KETERANGAN, "Keterangan wajib dipilih."),
  status: z.enum(STATUS, "Status wajib dipilih."),
});

export type PegawaiInput = z.input<typeof pegawaiSchema>;
export type PegawaiData = z.output<typeof pegawaiSchema>;

export const KOLOM_SORTIR = ["nik", "nitk", "nama", "jabatan", "unit", "mulaiKerja", "email", "telepon", "keterangan", "status"] as const;

/** Parameter URL daftar pegawai; nilai aneh diabaikan, bukan galat. */
export const filterSchema = z.object({
  q: z.string().trim().max(100).catch(""),
  jenis: z.enum(["FAKULTAS", "BIRO_BAGIAN", "LEMBAGA", "UPT_PUSAT", "PIMPINAN"]).optional().catch(undefined),
  unit: z.uuid().optional().catch(undefined),
  jabatan: z.string().max(150).optional().catch(undefined),
  status: z.enum(STATUS).optional().catch(undefined),
  sort: z.enum(KOLOM_SORTIR).catch("nama"),
  arah: z.enum(["asc", "desc"]).catch("asc"),
  hal: z.coerce.number().int().min(1).max(10_000).catch(1),
  per: z.coerce.number().refine((v) => [10, 25, 50, 100].includes(v)).catch(25),
});

export type Filter = z.output<typeof filterSchema>;

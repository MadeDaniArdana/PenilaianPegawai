// Dipakai browser dan server. Database juga membatasi 5 MB (CHECK berkas_maks_5mb).
export const MAKS_BYTE_BUKTI = 5 * 1024 * 1024;

export const formatUkuran = (byte: number) =>
  byte < 1024 * 1024
    ? `${Math.max(1, Math.round(byte / 1024))} KB`
    : `${(byte / 1024 / 1024).toLocaleString("id-ID", { maximumFractionDigits: 1 })} MB`;

export const pesanTerlaluBesar = (byte: number) =>
  `Ukuran berkas ${formatUkuran(byte)} melebihi batas 5 MB. Kecilkan ukurannya atau pilih berkas lain.`;

export const PESAN_TIPE_DITOLAK = "Jenis berkas ini tidak dapat diunggah. Gunakan PDF, foto, atau dokumen.";

export const BISA_DIPRATINJAU = ["application/pdf", "image/jpeg", "image/png", "image/gif", "image/webp"];

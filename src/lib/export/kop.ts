// Identitas kop. Alamat dan nama kepala diisi lewat variabel lingkungan.
export const kop = () => ({
  universitas: "Universitas Teknokrat Indonesia",
  unit: "Kepegawaian",
  alamat: process.env.KOP_ALAMAT || "",
  kepala: process.env.KOP_NAMA_KEPALA || "",
});

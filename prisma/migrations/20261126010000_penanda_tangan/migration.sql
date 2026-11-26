-- Judul jabatan penanda tangan yang bisa diubah. Tabel baru; data yang ada tidak berubah.
CREATE TABLE "penanda_tangan" (
    "kunci" TEXT NOT NULL,
    "jabatan" TEXT NOT NULL,

    CONSTRAINT "penanda_tangan_pkey" PRIMARY KEY ("kunci")
);

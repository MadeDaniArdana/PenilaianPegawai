-- CreateTable
CREATE TABLE "konfigurasi_satpam" (
    "id" TEXT NOT NULL,
    "aktif" BOOLEAN NOT NULL DEFAULT true,
    "bobotPendidikan" DECIMAL(5,2) NOT NULL DEFAULT 15,
    "bobotKompetensi" DECIMAL(5,2) NOT NULL DEFAULT 25,
    "bobotKinerja" DECIMAL(5,2) NOT NULL DEFAULT 40,
    "bobotKedisiplinan" DECIMAL(5,2) NOT NULL DEFAULT 20,
    "bobotTesFisik" DECIMAL(5,2) NOT NULL DEFAULT 10,
    "bobotBelaDiri" DECIMAL(5,2) NOT NULL DEFAULT 10,
    "bobotDriver" DECIMAL(5,2) NOT NULL DEFAULT 2,
    "bobotAzan" DECIMAL(5,2) NOT NULL DEFAULT 2,
    "bobotKelistrikan" DECIMAL(5,2) NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "konfigurasi_satpam_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "skor_satpam" (
    "id" TEXT NOT NULL,
    "kelompok" TEXT NOT NULL,
    "kunci" TEXT NOT NULL,
    "skor" DECIMAL(5,2) NOT NULL,

    CONSTRAINT "skor_satpam_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "skor_satpam_kelompok_kunci_key" ON "skor_satpam"("kelompok", "kunci");


-- Bawaan: konfigurasi aktif, skor pendidikan disalin dari tendik, skor bela diri karate.
INSERT INTO "konfigurasi_satpam" ("id", "aktif") VALUES (gen_random_uuid()::text, true);
INSERT INTO "skor_satpam" ("id", "kelompok", "kunci", "skor")
  SELECT gen_random_uuid()::text, 'PENDIDIKAN', "kunci", "skor" FROM "skor_referensi" WHERE "kelompok" = 'PENDIDIKAN';
INSERT INTO "skor_satpam" ("id", "kelompok", "kunci", "skor") VALUES
  (gen_random_uuid()::text, 'BELA_DIRI', 'HITAM', 100), (gen_random_uuid()::text, 'BELA_DIRI', 'COKLAT', 90),
  (gen_random_uuid()::text, 'BELA_DIRI', 'BIRU', 80), (gen_random_uuid()::text, 'BELA_DIRI', 'HIJAU', 70),
  (gen_random_uuid()::text, 'BELA_DIRI', 'KUNING', 60), (gen_random_uuid()::text, 'BELA_DIRI', 'PUTIH', 50);

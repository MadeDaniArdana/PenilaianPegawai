ALTER TABLE "pendidikan" ADD COLUMN "berkasTranskripId" TEXT;
ALTER TABLE "pendidikan" ADD CONSTRAINT "pendidikan_berkasTranskripId_fkey" FOREIGN KEY ("berkasTranskripId") REFERENCES "berkas"("id") ON DELETE SET NULL ON UPDATE CASCADE;

// Ekspor, Laporan, dan Talent Pool terhadap data yang ditinggalkan spec sebelumnya.
import { writeFileSync, mkdirSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { adminEmail, adminSandiBaru, masuk } from "./bantu";

test("ekspor berkop, laporan, dan matriks talent pool", async ({ page }) => {
  await masuk(page, adminEmail, adminSandiBaru);
  await expect(page).toHaveURL(/beranda/);
  mkdirSync("test-results", { recursive: true });

  const semua = ["pegawai", "pelatihan", "pendidikan", "prestasi", "organisasi", "kinerja", "penilaian", "kompetensi", "rekap"];
  for (const jenis of semua) {
    for (const [format, awalan] of [["pdf", "%PDF"], ["xlsx", "PK"]]) {
      const res = await page.request.get(`/api/ekspor/${jenis}?format=${format}`);
      expect(res.status(), `${jenis}.${format}`).toBe(200);
      const isi = await res.body();
      expect(isi.toString("latin1", 0, awalan.length)).toBe(awalan);
      writeFileSync(`test-results/data-${jenis}.${format}`, isi);
    }
  }

  await page.goto("/pegawai?status=NONAKTIF");
  const unduhan = page.waitForEvent("download");
  await page.getByRole("link", { name: "Ekspor Excel" }).click();
  expect((await unduhan).suggestedFilename()).toBe("data-pegawai.xlsx");

  // Tombol ada di setiap menu Rekam jejak dan Penilaian, dan unduhannya jalan.
  for (const url of ["/data/pendidikan", "/data/prestasi", "/data/organisasi", "/kinerja", "/penilaian", "/kompetensi", "/rekap"]) {
    await page.goto(url);
    await expect(page.getByRole("link", { name: "Ekspor PDF" }), url).toBeVisible();
    const berkas = page.waitForEvent("download");
    await page.getByRole("link", { name: "Ekspor Excel" }).click();
    expect((await berkas).suggestedFilename()).toBe(`data-${url.split("/").pop()}.xlsx`);
  }

  // Rekap nilai seperti lembar REKAP_NILAI: Andi total 40,00 pada periode yang sudah ditutup.
  await page.goto("/rekap");
  const andi = page.getByRole("row").filter({ hasText: "Andi E2E" });
  await expect(andi).toContainText("2026/2027");
  await expect(andi).toContainText("Staf TU, FTIK");
  await expect(andi).toContainText("40,00");

  // Tanda tangan: nama mengikuti jabatan, gambar diunggah lewat halaman konfigurasi.
  await page.goto("/pegawai?q=andi");
  await page.getByRole("button", { name: "Edit" }).click();
  await page.getByRole("dialog").getByLabel("Jabatan").fill("Kepala Kepegawaian");
  await page.getByRole("dialog").getByRole("button", { name: "Simpan" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.goto("/konfigurasi/tanda-tangan");
  await page.getByLabel("Gambar tanda tangan Andi E2E").setInputFiles({
    name: "ttd.png",
    mimeType: "image/png",
    buffer: Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64"),
  });
  await page.getByRole("button", { name: "Simpan gambar" }).click();
  await expect(page.getByRole("img", { name: "Tanda tangan Andi E2E" })).toBeVisible();
  const berttd = await page.request.get("/api/ekspor/rekap?format=pdf");
  expect(berttd.status()).toBe(200);

  await page.goto("/talent-pool");
  await page.getByRole("link", { name: "Potensi Kurang / Kinerja Sangat Tinggi: 56 pegawai" }).click();
  await expect(page.getByRole("listitem").filter({ hasText: "Andi E2E" })).toContainText("Total 40,00");
  await page.screenshot({ path: "test-results/talent-pool.png" });
});

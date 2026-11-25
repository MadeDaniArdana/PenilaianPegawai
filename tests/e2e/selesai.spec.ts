// Penilaian, konfigurasi, dan tutup periode. Nama "selesai" agar berjalan setelah fondasi dan rekam.
import { expect, test } from "@playwright/test";
import { adminEmail, adminSandiBaru, keluar, masuk, sandiPegawai } from "./bantu";

test("kinerja, penilaian, tutup periode, dan nilai saya", async ({ page }) => {
  test.setTimeout(240_000);
  await masuk(page, adminEmail, adminSandiBaru);

  // Plafon mudah diubah Kepegawaian
  await page.getByRole("link", { name: "Skor dan Bobot" }).click();
  await page.getByLabel("Plafon poin Pelatihan").fill("140");
  await page.getByRole("button", { name: "Simpan bobot dan plafon" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Simpan" }).click();
  await expect(page.getByText("Konfigurasi tersimpan.")).toBeVisible();

  // Periode aktif belum bisa ditutup: kinerja kosong
  await page.goto("/penilaian");
  await page.getByRole("button", { name: "Tutup Periode" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Tutup Periode" }).click();
  await expect(page.getByText(/Nilai kinerja belum diinput untuk 56 pegawai: Andi E2E;/)).toBeVisible();

  await page.goto("/kinerja");
  const baris = page.locator("tbody tr");
  await expect(baris).toHaveCount(56);
  await page.getByLabel("Ketercapaian Progja Andi E2E").fill("101");
  await baris.first().getByRole("button", { name: "Simpan" }).click();
  await expect(baris.first().getByRole("alert")).toContainText("maksimal 100");

  for (let i = 0; i < 56; i++) {
    const r = baris.nth(i);
    await r.getByRole("textbox").nth(0).fill("100");
    await r.getByRole("textbox").nth(1).fill("75");
    const tombol = r.getByRole("button", { name: "Simpan" });
    await tombol.click();
    await expect(tombol).toBeEnabled();
  }
  await page.reload();
  await expect(page.getByLabel("Kuesioner Andi E2E")).toHaveValue("75");

  // Andi: 1 pelatihan lokal diterima (70 poin / plafon 140 = 50) -> kompetensi 11,11; total 40,00
  await page.goto("/penilaian");
  const andi = page.getByRole("row", { name: /Andi E2E/ });
  await expect(andi).toContainText("11,11");
  await expect(andi).toContainText("40,00");
  await page.getByRole("button", { name: "Tutup Periode" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Tutup Periode" }).click();
  await expect(page.getByText("Periode ditutup: nilai berikut adalah salinan saat penutupan.")).toBeVisible();
  await page.screenshot({ path: "test-results/penilaian.png" });
  await keluar(page);

  await masuk(page, "andi@e2e.test", sandiPegawai);
  await page.getByRole("link", { name: "Nilai Saya" }).click();
  await expect(page.getByText("Total 40,00")).toBeVisible();
  await expect(page.getByText("Potensi Kurang / Kinerja Sangat Tinggi")).toBeVisible();
  await expect(page.getByText("Periode sudah ditutup; nilai ini final.")).toBeVisible();
  await page.screenshot({ path: "test-results/nilai-saya.png" });
  for (const url of ["/penilaian", "/kinerja", "/konfigurasi/penilaian"]) {
    await page.goto(url);
    await expect(page.getByText("This page could not be found.")).toBeVisible();
  }
});

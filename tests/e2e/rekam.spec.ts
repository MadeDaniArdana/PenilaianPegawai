// Siklus kirim, tolak, perbaiki, terima. Memakai akun yang dibuat fondasi.spec.ts (dijalankan lebih dulu).
import { expect, test } from "@playwright/test";
import { adminEmail, adminSandiBaru, keluar, masuk, sandiPegawai } from "./bantu";

const PDF = Buffer.from(
  "%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj\n" +
    "3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 200 200]>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF\n",
);

test("kirim, tolak, perbaiki, terima", async ({ page }) => {
  const galatKonsol: string[] = [];
  page.on("console", (m) => m.type() === "error" && galatKonsol.push(m.text()));

  // Pegawai menambah pelatihan
  await masuk(page, "E2E-A", sandiPegawai);
  await expect(page).toHaveURL(/saya/);
  await page.getByRole("link", { name: "+ Tambah Pelatihan" }).click();
  const form = page.getByRole("dialog");
  await form.getByLabel("Kategori").selectOption("INTERNAL");
  await expect(form.getByLabel("Lembaga")).toHaveValue("Universitas Teknokrat Indonesia");
  await form.getByLabel("Nama atau skema").fill("Pelayanan Prima");
  await form.getByLabel("Jenis pelatihan").fill("Pelayanan");
  await form.getByLabel("Level").selectOption("LOKAL");
  await form.getByLabel("Tanggal pelatihan").fill("2026-03-12");

  await form.getByRole("button", { name: "Kirim untuk Validasi" }).click();
  await expect(form.getByText("Bukti wajib dilampirkan sebelum dikirim untuk validasi.")).toBeVisible();

  await form.getByLabel("Berkas bukti").setInputFiles({ name: "besar.pdf", mimeType: "application/pdf", buffer: Buffer.alloc(6 * 1024 * 1024) });
  await expect(form.getByText("melebihi batas 5 MB")).toBeVisible();

  // Berkas tepat di bawah batas harus lolos lewat proxy dan Server Action
  const hampirPenuh = Buffer.concat([PDF, Buffer.alloc(5 * 1024 * 1024 - PDF.length, 32)]);
  await form.getByLabel("Berkas bukti").setInputFiles({ name: "sertifikat.pdf", mimeType: "application/pdf", buffer: hampirPenuh });
  await form.getByRole("button", { name: "Kirim untuk Validasi" }).click();
  await expect(page.getByRole("cell", { name: "Menunggu" })).toBeVisible();
  const tautanBukti = (await page.getByRole("link", { name: "Unduh" }).getAttribute("href"))!;
  await keluar(page);

  // Kepegawaian menolak
  await masuk(page, adminEmail, adminSandiBaru);
  await expect(page.getByTestId("jumlah-notifikasi")).toBeVisible();
  await page.getByRole("link", { name: "Validasi (1)" }).click();
  await expect(page.getByRole("region", { name: "Detail" })).toContainText("Pelayanan Prima");
  await expect(page.getByTitle("Pratinjau sertifikat.pdf")).toBeVisible();
  await page.screenshot({ path: "test-results/validasi.png" });
  await expect(page.getByRole("button", { name: "Tolak" })).toBeDisabled();
  await page.getByLabel("Catatan (wajib bila ditolak)").fill("Tanggal tidak sesuai sertifikat");
  await page.getByRole("button", { name: "Tolak" }).click();
  await expect(page.getByText("Tidak ada item yang menunggu validasi.")).toBeVisible();
  await keluar(page);

  // Pegawai memperbaiki
  await masuk(page, "E2E-A", sandiPegawai);
  await expect(page.getByText("1 item ditolak dan perlu diperbaiki")).toBeVisible();
  await page.locator("header summary").first().click();
  await page.getByRole("button", { name: /ditolak: Tanggal tidak sesuai/ }).click();
  await expect(page).toHaveURL(/rekam-jejak\?tab=pelatihan/);
  await page.getByRole("button", { name: "Perbaiki" }).click();
  await page.getByRole("dialog").getByLabel("Tanggal pelatihan").fill("2026-03-13");
  await page.getByRole("dialog").getByRole("button", { name: "Kirim untuk Validasi" }).click();
  await expect(page.getByRole("cell", { name: "Menunggu" })).toBeVisible();
  await keluar(page);

  // Kepegawaian menerima lewat notifikasi
  await masuk(page, adminEmail, adminSandiBaru);
  await page.getByRole("link", { name: "Validasi (1)" }).click();
  await page.getByRole("button", { name: "Terima" }).click();
  await expect(page.getByText("Tidak ada item yang menunggu validasi.")).toBeVisible();
  await page.goto("/data/pelatihan?status=DITERIMA");
  await expect(page.getByText("1 data ditemukan")).toBeVisible();
  await keluar(page);

  // Terkunci bagi pegawai
  await masuk(page, "E2E-A", sandiPegawai);
  await page.getByRole("link", { name: "Pelatihan dan Sertifikasi", exact: true }).click();
  await expect(page.getByRole("link", { name: "Pelatihan dan Sertifikasi", exact: true })).toHaveAttribute("aria-current", "page");
  await expect(page.getByText("Hubungi Kepegawaian untuk perubahan")).toBeVisible();
  await expect(page.getByRole("button", { name: /^(Edit|Perbaiki|Hapus)$/ })).toHaveCount(0);
  expect((await page.request.get(tautanBukti)).status()).toBe(200);
  await page.screenshot({ path: "test-results/rekam-jejak.png" });
  await keluar(page);

  // Tanpa sesi, bukti tidak bisa diambil
  const anonim = await page.request.get(tautanBukti, { maxRedirects: 0 });
  expect(anonim.status()).toBe(307);

  expect(galatKonsol.filter((g) => /Content Security Policy|frame/i.test(g))).toEqual([]);
});

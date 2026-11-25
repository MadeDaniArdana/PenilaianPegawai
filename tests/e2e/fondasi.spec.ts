// Alur utama Fase 1 lewat browser. Jalankan terhadap stack BARU (admin belum pernah ganti kata sandi):
//   docker compose down -v && docker compose up -d --build && npm run test:e2e
// Perintah `down -v` menghapus seluruh data: hanya untuk server percobaan.
import { expect, test, type Page } from "@playwright/test";
import ExcelJS from "exceljs";

const adminEmail = process.env.SEED_ADMIN_EMAIL!;
const adminSandiAwal = process.env.SEED_ADMIN_PASSWORD!;
const adminSandiBaru = `${adminSandiAwal}-baru`;
const sandiPegawai = "sandi-pegawai-e2e";

async function masuk(page: Page, email: string, sandi: string) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Kata sandi").fill(sandi);
  await page.getByRole("button", { name: "Masuk" }).click();
}

async function gantiSandi(page: Page, lama: string, baru: string) {
  await expect(page).toHaveURL(/ganti-sandi/);
  await page.getByLabel("Kata sandi saat ini").fill(lama);
  await page.getByLabel("Kata sandi baru (minimal 10 karakter)").fill(baru);
  await page.getByLabel("Ulangi kata sandi baru").fill(baru);
  await page.getByRole("button", { name: "Simpan kata sandi" }).click();
}

async function keluar(page: Page) {
  await page.locator("summary").click();
  await page.getByRole("button", { name: "Keluar" }).click();
  await expect(page).toHaveURL(/login/);
}

async function tambahPegawai(page: Page, nik: string, nama: string, email: string) {
  await page.getByRole("button", { name: "+ Tambah" }).click();
  const panel = page.getByRole("dialog");
  await panel.getByLabel("NIK", { exact: true }).fill(nik);
  await panel.getByLabel("Nama lengkap dan gelar").fill(nama);
  await panel.getByLabel("Jabatan").fill("Staf TU, FTIK");
  await panel.getByLabel("Unit Kerja").selectOption({ label: "FTIK" });
  await panel.getByLabel("Mulai Kerja").fill("01/02/2020");
  await panel.getByLabel("Email").fill(email);
  await panel.getByRole("button", { name: "Simpan" }).click();
  const sandi = await page.getByTestId("sandi-sementara").textContent();
  await page.keyboard.press("Escape");
  return sandi!;
}

test("login, kelola pegawai, impor, periode, dan isolasi pegawai", async ({ page }) => {
  await masuk(page, adminEmail, "salah-sekali");
  await expect(page.getByText("Email atau kata sandi salah.")).toBeVisible();

  await masuk(page, adminEmail, adminSandiAwal);
  await gantiSandi(page, adminSandiAwal, adminSandiBaru);
  await expect(page).toHaveURL(/beranda/);

  await page.getByRole("link", { name: "Data Pegawai" }).click();
  const sandiA = await tambahPegawai(page, "E2E-A", "Andi E2E", "andi@e2e.test");
  await tambahPegawai(page, "E2E-B", "Bunga E2E", "bunga@e2e.test");
  await expect(page.getByText("2 pegawai ditemukan")).toBeVisible();

  // Filter, sortir, dan ubah status
  await page.getByLabel("Cari nama atau NIK").fill("bunga");
  await page.getByRole("button", { name: "Terapkan" }).click();
  await expect(page.getByText("1 pegawai ditemukan")).toBeVisible();
  await page.getByLabel("Ubah status Bunga E2E").selectOption("NONAKTIF");
  await page.getByRole("alertdialog").getByRole("button", { name: "Ubah" }).click();
  await expect(page.getByRole("cell", { name: "Nonaktif", exact: true })).toBeVisible();
  await page.getByRole("link", { name: "Reset", exact: true }).click();
  await page.getByRole("link", { name: "NIK", exact: true }).click();
  await expect(page).toHaveURL(/sort=nik/);

  // Impor 55 baris
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("Pegawai");
  ws.addRow(["NIK", "NITK", "Nama", "Jabatan", "Unit Kerja", "Mulai Kerja", "Email", "Status"]);
  for (let i = 1; i <= 55; i++) {
    ws.addRow([`IMP-${i}`, "", `Impor ${i}`, "Staf", i > 40 ? "PusTik" : "FTIK", "10/10/2019", `imp${i}@e2e.test`, ""]);
  }
  ws.addRow(["IMP-1", "", "Duplikat", "Staf", "FTIK", "10/10/2019", "dup@e2e.test", ""]);

  await page.goto("/pegawai/impor");
  const templat = await page.request.get("/api/impor/templat");
  expect(templat.headers()["content-disposition"]).toContain("templat-impor-pegawai.xlsx");
  await page.getByLabel("Berkas Excel").setInputFiles({
    name: "pegawai.xlsx",
    mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    buffer: Buffer.from(await wb.xlsx.writeBuffer()),
  });
  await page.getByRole("button", { name: "Pratinjau" }).click();
  await expect(page.getByText("55 baris valid, 1 bermasalah.")).toBeVisible();
  await page.getByRole("button", { name: "Simpan 55 baris valid" }).click();
  await expect(page.getByText("55 pegawai tersimpan.")).toBeVisible();
  const unduhan = page.waitForEvent("download");
  await page.getByRole("button", { name: "Unduh kata sandi awal (CSV)" }).click();
  expect((await unduhan).suggestedFilename()).toBe("akun-pegawai-baru.csv");

  await page.goto("/pegawai");
  await expect(page.getByText("57 pegawai ditemukan")).toBeVisible();
  await expect(page.getByText("Halaman 1 dari 3")).toBeVisible();

  // Periode
  await page.goto("/konfigurasi/periode");
  await page.getByRole("button", { name: "+ Tambah" }).click();
  await page.getByLabel("Tahun Akademik").fill("2026/2027");
  await page.getByLabel("Semester").selectOption("GENAP");
  await page.getByLabel("Tanggal mulai").fill("01/03/2027");
  await page.getByLabel("Tanggal selesai").fill("31/08/2027");
  await page.getByRole("button", { name: "Simpan" }).click();
  await page.getByRole("button", { name: "Aktifkan" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Aktifkan" }).click();
  await expect(page.getByText("Periode: 2026/2027 Genap")).toBeVisible();
  await keluar(page);

  // Pegawai A
  await masuk(page, "andi@e2e.test", sandiA);
  await gantiSandi(page, sandiA, sandiPegawai);
  await expect(page).toHaveURL(/profil/);
  await expect(page.getByText("E2E-A")).toBeVisible();

  await page.goto("/profil?pegawaiId=E2E-B&nik=E2E-B");
  await expect(page.getByText("E2E-A")).toBeVisible();
  await expect(page.getByText("E2E-B")).toHaveCount(0);

  for (const url of ["/pegawai", "/pegawai?q=bunga", "/pegawai/impor", "/beranda", "/konfigurasi/periode"]) {
    await page.goto(url);
    await expect(page.getByText("This page could not be found.")).toBeVisible();
    await expect(page.getByText("Bunga E2E")).toHaveCount(0);
  }
  expect((await page.request.get("/api/impor/templat")).status()).toBe(404);
  await page.goto("/profil");
  await keluar(page);

  // Akun nonaktif tidak bisa login; tanpa sesi diarahkan ke login
  await masuk(page, "bunga@e2e.test", "apa-saja-123");
  await expect(page.getByText("Email atau kata sandi salah.")).toBeVisible();
  await page.goto("/pegawai");
  await expect(page).toHaveURL(/login/);
});

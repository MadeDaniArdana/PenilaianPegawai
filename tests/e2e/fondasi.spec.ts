// Alur utama Fase 1. Jalankan terhadap stack uji BARU; caranya ada di docker-compose.e2e.yml.
import { expect, test, type Page } from "@playwright/test";
import ExcelJS from "exceljs";
import { adminEmail, adminSandiAwal, adminSandiBaru, gantiSandi, keluar, masuk, sandiPegawai } from "./bantu";

async function tambahPegawai(page: Page, nik: string, nama: string, email: string) {
  await page.getByRole("button", { name: "+ Tambah" }).click();
  const panel = page.getByRole("dialog");
  await panel.getByLabel("NIK", { exact: true }).fill(nik);
  await panel.getByLabel("Nama lengkap dan gelar").fill(nama);
  await panel.getByLabel("Jabatan").click();
  await panel.getByRole("option", { name: "Staff" }).click();
  await panel.getByLabel("Unit Kerja").click();
  await panel.getByRole("option", { name: "FTIK", exact: true }).click();
  await panel.getByLabel("Mulai Kerja").fill("2020-02-01");
  await panel.getByLabel("Email").fill(email);
  await panel.getByLabel("Keterangan").click();
  await panel.getByRole("option", { name: "Tetap" }).click();
  await panel.getByRole("button", { name: "Simpan" }).click();
  const sandi = await page.getByTestId("sandi-sementara").textContent();
  await page.keyboard.press("Escape");
  return sandi!;
}

test("login, kelola pegawai, impor, periode, dan isolasi pegawai", async ({ page }) => {
  await masuk(page, adminEmail, "salah-sekali");
  await expect(page.getByText("NIK/email atau kata sandi salah.")).toBeVisible();

  await masuk(page, adminEmail, adminSandiAwal);
  await gantiSandi(page, adminSandiAwal, adminSandiBaru);
  await expect(page).toHaveURL(/beranda/);

  await page.getByRole("link", { name: "Data Pegawai" }).click();
  const sandiA = await tambahPegawai(page, "E2E-A", "Andi E2E", "andi@e2e.test");
  await tambahPegawai(page, "E2E-B", "Bunga E2E", "bunga@e2e.test");
  await expect(page.getByText("2 pegawai ditemukan")).toBeVisible();

  // Filter, sortir, dan ubah status
  await page.getByLabel("Cari nama atau NIK").fill("bunga");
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
  ws.addRow(["NIK", "NITK", "Nama", "Jabatan", "Unit Kerja", "Mulai Kerja", "Email", "No Telp", "Keterangan", "Status"]);
  for (let i = 1; i <= 55; i++) {
    ws.addRow([`IMP-${i}`, "", `Impor ${i}`, "Staf", i > 40 ? "PusTik" : "FTIK", "10/10/2019", `imp${i}@e2e.test`, "", "Tetap", ""]);
  }
  ws.addRow(["IMP-1", "", "Duplikat", "Staf", "FTIK", "10/10/2019", "dup@e2e.test", "", "Tetap", ""]);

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
  await page.getByLabel("Tanggal mulai").fill("2027-03-01");
  await page.getByLabel("Tanggal selesai").fill("2027-08-31");
  await page.getByRole("button", { name: "Simpan" }).click();
  await page.getByRole("button", { name: "Aktifkan" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Aktifkan" }).click();
  await expect(page.getByText("Periode: 2026/2027 Genap")).toBeVisible();
  await keluar(page);

  // Pegawai A
  await masuk(page, "E2E-A", sandiA);
  await gantiSandi(page, sandiA, sandiPegawai);
  await expect(page).toHaveURL(/saya/);
  await page.locator("header summary").last().click(); // menu akun di kanan atas
  await page.getByRole("link", { name: "Profil Saya" }).click();
  await expect(page.getByText("E2E-A")).toBeVisible();

  await page.goto("/profil?pegawaiId=E2E-B&nik=E2E-B");
  await expect(page.getByText("E2E-A")).toBeVisible();
  await expect(page.getByText("E2E-B")).toHaveCount(0);

  for (const url of ["/pegawai", "/pegawai?q=bunga", "/pegawai/impor", "/beranda", "/konfigurasi/periode", "/validasi", "/data/pelatihan", "/rekam-jejak-pegawai", "/kompetensi", "/kompetensi/00000000-0000-4000-8000-000000000000", "/rekap", "/penilaian"]) {
    await page.goto(url);
    await expect(page.getByText("This page could not be found.")).toBeVisible();
    await expect(page.getByText("Bunga E2E")).toHaveCount(0);
  }
  expect((await page.request.get("/api/impor/templat")).status()).toBe(404);
  await page.goto("/profil");
  await keluar(page);

  // Akun nonaktif tidak bisa login; tanpa sesi diarahkan ke login
  await masuk(page, "E2E-B", "apa-saja-123");
  await expect(page.getByText("NIK/email atau kata sandi salah.")).toBeVisible();
  await page.goto("/pegawai");
  await expect(page).toHaveURL(/login/);
});

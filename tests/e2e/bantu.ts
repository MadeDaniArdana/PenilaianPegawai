import { expect, type Page } from "@playwright/test";

export const adminEmail = process.env.SEED_ADMIN_EMAIL!;
export const adminSandiAwal = process.env.SEED_ADMIN_PASSWORD!;
export const adminSandiBaru = `${adminSandiAwal}-baru`;
export const sandiPegawai = "sandi-pegawai-e2e";

export async function masuk(page: Page, identitas: string, sandi: string) {
  await page.goto("/login");
  await page.getByLabel("NIK atau Email").fill(identitas);
  await page.getByLabel("Kata sandi").fill(sandi);
  await page.getByRole("button", { name: "Masuk" }).click();
}

export async function gantiSandi(page: Page, lama: string, baru: string) {
  await expect(page).toHaveURL(/ganti-sandi/);
  await page.getByLabel("Kata sandi saat ini").fill(lama);
  await page.getByLabel("Kata sandi baru (minimal 10 karakter)").fill(baru);
  await page.getByLabel("Ulangi kata sandi baru").fill(baru);
  await page.getByRole("button", { name: "Simpan kata sandi" }).click();
}

export async function keluar(page: Page) {
  await page.locator("header summary").last().click(); // summary pertama = lonceng
  await page.getByRole("button", { name: "Keluar" }).click();
  await expect(page).toHaveURL(/login/);
}

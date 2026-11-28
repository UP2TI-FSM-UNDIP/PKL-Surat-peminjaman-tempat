import { expect, type APIRequestContext, type Page } from '@playwright/test';
import { loginAs } from './auth';

const API_BASE = 'http://127.0.0.1:18100/api';

export type ApproverRole = 'spv-sumberdaya' | 'manajer-tata-usaha' | 'wadek2';

/** Ganti user di context browser yang sama (cookie session lama dibuang). */
export async function switchTo(page: Page, role: Parameters<typeof loginAs>[1]) {
  await page.context().clearCookies();
  return loginAs(page, role);
}

/** Buka detail pengajuan dari antrean role lalu tekan Tinjau. */
export async function openFromQueue(page: Page, role: ApproverRole, purpose: string): Promise<void> {
  await page.goto(`/${role}`);
  const row = page.getByRole('row').filter({ hasText: purpose });
  await row.getByRole('button', { name: 'Tinjau' }).click();
  await expect(page.getByRole('heading', { name: purpose })).toBeVisible();
}

export async function approveAs(page: Page, role: ApproverRole, purpose: string): Promise<void> {
  await switchTo(page, role);
  await openFromQueue(page, role, purpose);
  await page.getByRole('button', { name: 'Setujui' }).click();
  await page.getByRole('button', { name: 'Ya, setujui' }).click();
  await expect(page).toHaveURL(new RegExp(`/${role}$`), { timeout: 15_000 });
}

/** Status dokumen dibaca lewat API lama dengan token dev pemiliknya. */
export async function documentStatus(request: APIRequestContext, token: string, documentId: number): Promise<string> {
  const response = await request.get(`${API_BASE}/documents/${documentId}`, {
    headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' },
  });
  expect(response.ok()).toBeTruthy();
  return (await response.json()).data.status;
}

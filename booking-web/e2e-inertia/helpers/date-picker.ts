import { expect, type Locator, type Page } from '@playwright/test';

/**
 * Buka DatePicker dan navigasikan kalender ke bulan `isoDate`.
 * Mengembalikan sel tanggal tanpa mengklik tanggal tersebut.
 */
export async function openDatePickerAt(
  page: Page,
  label: string,
  isoDate: string,
  index = 0,
): Promise<Locator> {
  await page.getByLabel(label).nth(index).click();
  await expect(page.locator('[data-day]').first()).toBeVisible();

  const day = page.locator(`[data-day="${isoDate}"]`);
  const targetMonth = isoDate.slice(0, 7);

  for (let attempt = 0; attempt < 36; attempt += 1) {
    if ((await day.count()) > 0) break;

    const firstDay = page.locator('[data-day]:not([data-outside])').first();
    const currentMonth = (await firstDay.getAttribute('data-day'))?.slice(0, 7);
    if (!currentMonth) break;

    await page
      .getByRole('button', {
        name:
          currentMonth < targetMonth ? 'Bulan berikutnya' : 'Bulan sebelumnya',
      })
      .click();
  }

  await expect(day).toBeVisible();
  return day;
}

/**
 * Pilih tanggal lewat DatePicker shadcn. `data-day` disediakan react-day-picker
 * pada sel tanggal, jadi helper ini tidak bergantung pada teks lokal.
 */
export async function pickDate(
  page: Page,
  label: string,
  isoDate: string,
  index = 0,
) {
  const day = await openDatePickerAt(page, label, isoDate, index);
  await day.locator('button').click();
  await expect(day).toHaveCount(0);
}

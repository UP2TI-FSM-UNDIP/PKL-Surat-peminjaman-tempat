import { expect, type Locator, type Page } from '@playwright/test';

/**
 * Buka kalender untuk field tanggal ber-label `label` (`index` bila ada lebih
 * dari satu), lalu navigasikan ke bulan `isoDate`. Mengembalikan sel tanggal
 * tanpa mengklik tanggal tersebut.
 */
export async function openDatePickerAt(
  page: Page,
  label: string,
  isoDate: string,
  index = 0,
): Promise<Locator> {
  await openCalendar(page, label, index);
  await expect(page.locator('[data-day]').first()).toBeVisible();

  const day = page.locator(`[data-day="${isoDate}"]`);
  const targetMonth = isoDate.slice(0, 7);

  for (let attempt = 0; attempt < 36; attempt += 1) {
    if ((await day.count()) > 0) break;

    const firstDay = page.locator('[data-day]:not([data-outside])').first();
    const currentMonth = (await firstDay.getAttribute('data-day'))?.slice(0, 7);
    if (!currentMonth) break;

    // DatePicker shadcn memakai "Bulan berikutnya"; DateInput memakai label
    // default react-day-picker ("Go to the Next Month").
    await page
      .getByRole('button', {
        name:
          currentMonth < targetMonth
            ? /Next Month|Bulan berikutnya/
            : /Previous Month|Bulan sebelumnya/,
      })
      .click();
  }

  await expect(day).toBeVisible();
  return day;
}

/**
 * Pilih tanggal lewat DatePicker shadcn atau DateInput. `data-day` disediakan
 * react-day-picker pada sel tanggal, jadi helper ini tidak bergantung pada teks lokal.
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

/**
 * Buka kalender lewat tombol yang terlihat. `DateInput` hanya menyisakan input
 * native tersembunyi (sr-only) ber-label. Input itu tidak bisa diklik, jadi
 * tombol "Buka kalender" tepat setelahnya yang dipakai. DatePicker shadcn
 * adalah tombol itu sendiri.
 */
async function openCalendar(page: Page, label: string, index: number): Promise<void> {
  const field = page.getByLabel(label).nth(index);
  await field.waitFor({ state: 'attached' });

  const trigger = field.locator('xpath=following-sibling::button[@aria-label="Buka kalender"]');
  const target = (await trigger.count()) > 0 ? trigger : field;
  await target.click();
}

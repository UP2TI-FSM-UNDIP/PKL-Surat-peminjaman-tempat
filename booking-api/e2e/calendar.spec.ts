import { expect, test } from '@playwright/test';
import { loginAs } from './helpers/auth';
import { bookingDates } from './helpers/date';
import { pickDate } from './helpers/date-picker';
import { createTwoSlotDraft } from './helpers/reservation';

test('kalender menampilkan warna, multi-slot, filter, dan copy tanggal', async ({ page }) => {
  const dates = bookingDates(test.info().retry);
  const suffix = test.info().retry ? ` #${test.info().retry}` : '';
  const purpose = `Calendar Test${suffix}`;
  await loginAs(page, 'peminjam');

  await createTwoSlotDraft(page.request, {
    purpose,
    date: dates.g,
    secondDate: dates.o,
  });

  await page.goto('/peminjam/');
  await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible();

  const events = page.locator('.fc-event', { hasText: purpose });
  const target = new Date(`${dates.g}T00:00:00`);
  const now = new Date();
  const monthDiff = (target.getFullYear() - now.getFullYear()) * 12 + target.getMonth() - now.getMonth();

  for (let index = 0; index < monthDiff; index += 1) {
    await page.locator('.fc-next-button').click();
  }

  await expect(events.first()).toBeVisible();
  // Status reservasi memakai warna pink pada garis kiri event.
  await expect(events.first()).toHaveCSS('border-left-color', 'rgb(236, 72, 153)');
  await events.first().click();

  const dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('heading', { name: purpose })).toBeVisible();
  await expect(dialog.getByText('F104', { exact: false }).first()).toBeVisible();
  // Seperti main, rangkuman slot disembunyikan selama status masih reservasi.
  await expect(dialog.getByText('Rangkuman slot')).toHaveCount(0);
  await expect(dialog.getByRole('row')).toHaveCount(0);
  await expect(dialog.getByText('Proposal belum lengkap')).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Lengkapi pengajuan' })).toBeVisible();
  await dialog.getByRole('button', { name: 'Tutup' }).click();

  // Dua slot dibuat pada tanggal berbeda; pastikan event tanggal kedua juga tampil.
  const targetSecond = new Date(`${dates.o}T00:00:00`);
  const secondMonthDiff =
    (targetSecond.getFullYear() - target.getFullYear()) * 12 +
    targetSecond.getMonth() - target.getMonth();
  for (let index = 0; index < secondMonthDiff; index += 1) {
    await page.locator('.fc-next-button').click();
  }
  await expect(
    page.locator(`.fc-daygrid-day[data-date="${dates.o}"] .fc-event`, { hasText: purpose }),
  ).toBeVisible();
  for (let index = 0; index < secondMonthDiff; index += 1) {
    await page.locator('.fc-prev-button').click();
  }

  const filter = page.locator('button[aria-pressed]').filter({ hasText: 'Reservasi' });
  await filter.click();
  await expect(events).toHaveCount(0);
  await filter.click();
  await expect(events.first()).toBeVisible();

  await page
    .locator(`.fc-daygrid-day[data-date="${dates.g}"] .fc-daygrid-day-number`)
    .click();
  const dateDialog = page.getByRole('dialog');
  await expect(
    dateDialog.getByRole('heading', { name: 'Pilih jenis pengajuan' }),
  ).toBeVisible();
  const expectedDate = new Date(`${dates.g}T00:00:00`).toLocaleDateString('id-ID', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
  await expect(dateDialog.getByText(expectedDate)).toBeVisible();
  await dateDialog.getByRole('button', { name: /Reservasi/ }).click();
  await expect(page).toHaveURL(/\/peminjam\/pinjam\/baru\?/);
  await expect(page.getByLabel('Tanggal')).toHaveValue(dates.g);
});

test('matriks ketersediaan ruang memuat jadwal per ruang dan tanggal', async ({ page }) => {
  const dates = bookingDates(test.info().retry);
  const suffix = test.info().retry ? ` #${test.info().retry}` : '';
  const purpose = `Matrix Test${suffix}`;
  await loginAs(page, 'peminjam');

  await createTwoSlotDraft(page.request, {
    purpose,
    // Offset s/t khusus tes ini: draft F104 di tanggal spec lain membuat slot mereka bentrok.
    date: dates.s,
    secondDate: dates.t,
  });

  await page.goto('/peminjam/');
  await page.getByRole('button', { name: 'Ruang', exact: true }).click();
  // Rentang awal hari ini; data datang dari partial reload prop `availability`.
  await expect(page.getByText(/ruang kosong di seluruh rentang/)).toBeVisible();

  await pickDate(page, 'Tanggal Dari', dates.s);
  await pickDate(page, 'Tanggal Sampai', dates.t);

  const row = page.getByRole('row').filter({ has: page.getByRole('rowheader', { name: /F104/ }) });
  const booked = row.locator(`button[title*="${purpose}"]`);
  await expect(booked).toHaveCount(2);
  await expect(booked.first()).toContainText('1 jadwal');

  await booked.first().click();
  await page.getByRole('dialog').getByText(purpose).click();
  await expect(page.getByRole('dialog').getByRole('heading', { name: purpose })).toBeVisible();
});

test('matriks ketersediaan ruang bisa dicoba ulang setelah partial reload gagal', async ({ page }) => {
  await loginAs(page, 'peminjam');
  // Jaringan putus untuk partial reload pertama; request berikutnya diteruskan.
  let failed = false;
  await page.route(/availability_from=/, (route) => {
    if (failed) return route.continue();
    failed = true;
    return route.abort('internetdisconnected');
  });

  await page.goto('/peminjam/');
  await page.getByRole('button', { name: 'Ruang', exact: true }).click();
  const alert = page.getByRole('alert').filter({ hasText: 'Gagal memuat data ketersediaan ruang' });
  await expect(alert).toBeVisible();
  await expect(page.getByText('Memuat ketersediaan ruang…')).toHaveCount(0);

  await alert.getByRole('button', { name: 'Coba lagi' }).click();
  await expect(page.getByText(/ruang kosong di seluruh rentang/)).toBeVisible();
  await expect(alert).toHaveCount(0);
});

test('kalender tidak dimuat ulang saat dashboard dibuka', async ({ page }) => {
  const reloads: string[] = [];
  page.on('request', (request) => {
    if (request.headers()['x-inertia-partial-data'] === 'calendar') reloads.push(request.url());
  });
  await loginAs(page, 'peminjam');
  await page.goto('/peminjam');
  await expect(page.locator('.fc-daygrid-day')).toHaveCount(42);

  // Ganti bulan adalah pemuatan pertama; pemuatan saat halaman dibuka akan tercatat sebelumnya.
  const next = page.waitForResponse((response) => response.request().headers()['x-inertia-partial-data'] === 'calendar');
  await page.locator('.fc-next-button').click();
  await next;
  expect(reloads).toHaveLength(1);
});

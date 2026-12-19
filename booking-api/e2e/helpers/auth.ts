import { expect, type APIRequestContext, type Page } from '@playwright/test';
import { inertiaProps } from './web';

export type DevRole = 'admin' | 'staff-akademik' | 'spv-akademik' | 'wadek1' | 'spv-sumberdaya' | 'peminjam' | 'dosen';

const ROLE_EMAILS: Record<DevRole, string> = {
  admin: 'admin@fsm.undip.ac.id',
  'staff-akademik': 'staff.akademik@fsm.undip.ac.id',
  'spv-akademik': 'spv.akademik@fsm.undip.ac.id',
  wadek1: 'wadek1@fsm.undip.ac.id',
  'spv-sumberdaya': 'spv@fsm.undip.ac.id',
  peminjam: 'mahasiswa@student.undip.ac.id',
  dosen: 'dosen@undip.ac.id',
};

export interface DevUser {
  id: number;
  name: string;
  email: string;
}

function contextOf(target: Page | APIRequestContext): APIRequestContext {
  return 'goto' in target ? target.request : target;
}

async function devLogin(request: APIRequestContext, userId: number): Promise<DevUser> {
  const login = await request.post('api/dev/login', {
    data: { user_id: userId },
    headers: { Accept: 'application/json' },
  });
  expect(login.ok(), `dev login → ${login.status()}`).toBeTruthy();
  return ((await login.json()) as { user: DevUser }).user;
}

/**
 * Dev login yang memasang cookie session di context target. Untuk Page,
 * cookie dipakai bersama browser; untuk fixture `request`, cookie terpisah.
 */
export async function loginAs(target: Page | APIRequestContext, role: DevRole): Promise<DevUser> {
  const request = contextOf(target);
  const session = await request.get('api/dev/session');
  expect(session.ok(), `dev session → ${session.status()}`).toBeTruthy();

  const { accounts } = (await session.json()) as { accounts: Array<{ user_id: number; email: string }> };
  const account = accounts.find((item) => item.email === ROLE_EMAILS[role]);
  if (!account) throw new Error(`Akun dev untuk role ${role} tidak ditemukan`);

  return devLogin(request, account.user_id);
}

/**
 * Login sebagai akun seed tanpa akun dev (tanpa role / profil belum lengkap).
 * ID dicari dari props halaman admin users, lalu masuk lewat dev login.
 */
export async function loginAsEmail(page: Page, email: string): Promise<void> {
  await loginAs(page, 'admin');
  const { users } = await inertiaProps<{ users: Array<{ id: number; email: string }> }>(
    page.request,
    `admin/users?search=${encodeURIComponent(email)}`,
  );
  const user = users.find((item) => item.email === email);
  if (!user) throw new Error(`Akun seed ${email} tidak ditemukan`);

  await page.context().clearCookies();
  await devLogin(page.request, user.id);
}

export async function loginWithoutRole(page: Page): Promise<void> {
  await loginAsEmail(page, 'norole@example.test');
}

export async function loginAsProfile(page: Page): Promise<void> {
  await loginAsEmail(page, 'profile@example.test');
}

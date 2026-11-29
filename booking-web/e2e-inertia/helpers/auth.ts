import { expect, type Page } from '@playwright/test';

export type DevRole =
  | 'admin'
  | 'wadek2'
  | 'manajer-tata-usaha'
  | 'spv-sumberdaya'
  | 'peminjam'
  | 'dosen';

const ROLE_EMAILS: Record<DevRole, string> = {
  admin: 'admin@fsm.undip.ac.id',
  wadek2: 'wadek2@fsm.undip.ac.id',
  'manajer-tata-usaha': 'tu@fsm.undip.ac.id',
  'spv-sumberdaya': 'spv@fsm.undip.ac.id',
  peminjam: 'mahasiswa@student.undip.ac.id',
  dosen: 'dosen@undip.ac.id',
};

export interface LoginResponse {
  token: string;
  user: { id: number; name: string; email: string };
}

/**
 * Dev login lewat page.request agar cookie session tersimpan di context
 * browser yang sama. Token ikut dikembalikan untuk setup data via API lama.
 */
export async function loginAs(page: Page, role: DevRole): Promise<LoginResponse> {
  const session = await page.request.get('api/dev/session');
  expect(session.ok()).toBeTruthy();

  const { accounts } = (await session.json()) as {
    accounts: Array<{ user_id: number; email: string }>;
  };
  const account = accounts.find((item) => item.email === ROLE_EMAILS[role]);
  if (!account) throw new Error(`Akun dev untuk role ${role} tidak ditemukan`);

  const login = await page.request.post('api/dev/login', {
    data: { user_id: account.user_id },
    headers: { Accept: 'application/json' },
  });
  expect(login.ok()).toBeTruthy();

  return (await login.json()) as LoginResponse;
}

/**
 * Login sebagai akun seed berdasarkan email (mis. tanpa role, profil belum
 * lengkap). ID dicari lewat API user (token admin), lalu masuk lewat dev
 * login. `POST /login` tidak dipakai karena throttle tamu berbagi kunci per
 * IP dengan dev login sehingga cepat kena 429.
 */
export async function loginAsEmail(page: Page, email: string): Promise<void> {
  const admin = await loginAs(page, 'admin');
  const users = await page.request.get('api/users', {
    params: { search: email },
    headers: { Authorization: `Bearer ${admin.token}`, Accept: 'application/json' },
  });
  expect(users.ok()).toBeTruthy();
  const body = await users.json();
  const list = (body.data?.data ?? body.data) as Array<{ id: number; email: string }>;
  const user = list.find((item) => item.email === email);
  if (!user) throw new Error(`Akun seed ${email} tidak ditemukan`);

  await page.context().clearCookies();
  const login = await page.request.post('api/dev/login', {
    data: { user_id: user.id },
    headers: { Accept: 'application/json' },
  });
  expect(login.ok()).toBeTruthy();
}

/** Login sebagai akun seed tanpa role. */
export async function loginWithoutRole(page: Page): Promise<void> {
  await loginAsEmail(page, 'norole@example.test');
}

/** Login sebagai akun seed yang profilnya belum lengkap. */
export async function loginAsProfile(page: Page): Promise<void> {
  await loginAsEmail(page, 'profile@example.test');
}

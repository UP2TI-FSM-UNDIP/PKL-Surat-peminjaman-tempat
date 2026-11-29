import { expect, type APIRequestContext, type APIResponse } from '@playwright/test';

export type MultipartValue = string | number | boolean | { name: string; mimeType: string; buffer: Buffer };

/**
 * Token XSRF dari cookie context; dipasang Laravel di setiap respons web, termasuk dev login.
 * `page.request` memakai cookie jar context browser, dan `storageState()` mengembalikan cookie
 * itu, jadi cabang Page tidak butuh pembacaan context terpisah.
 */
async function xsrfToken(request: APIRequestContext): Promise<string> {
  const { cookies } = await request.storageState();
  const cookie = cookies.find((item) => item.name === 'XSRF-TOKEN');
  if (!cookie) throw new Error('Cookie XSRF-TOKEN belum ada; login lewat loginAs() dulu');
  return decodeURIComponent(cookie.value);
}

/**
 * Kirim form ke route web Inertia (bukan API). Redirect tidak diikuti agar
 * tes bisa memeriksa tujuan redirect. PUT/DELETE multipart memakai method spoofing.
 */
export async function webSubmit(
  request: APIRequestContext,
  method: 'POST' | 'PUT' | 'DELETE',
  path: string,
  body: { data?: unknown; multipart?: Record<string, MultipartValue> } = {},
): Promise<APIResponse> {
  const headers = { 'X-XSRF-TOKEN': await xsrfToken(request), Accept: 'text/html' };

  if (body.multipart) {
    const multipart = method === 'POST' ? body.multipart : { ...body.multipart, _method: method };
    return request.post(path, { headers, multipart, maxRedirects: 0 });
  }

  return request.fetch(path, { method, headers, data: body.data, maxRedirects: 0 });
}

/** Lokasi redirect relatif terhadap origin, mis. `/peminjam/pinjam/abc/proposal`. */
export function redirectPath(response: APIResponse): string {
  expect(response.status(), `status ${response.status()} untuk ${response.url()}`).toBe(302);
  return new URL(response.headers()['location'] ?? '', response.url()).pathname;
}

const ENTITIES: Array<[RegExp, string]> = [
  [/&quot;/g, '"'],
  [/&#039;/g, "'"],
  [/&lt;/g, '<'],
  [/&gt;/g, '>'],
  [/&amp;/g, '&'],
];

/** Props halaman Inertia dari atribut `data-page` HTML respons pertama. */
export async function inertiaProps<T>(request: APIRequestContext, path: string): Promise<T> {
  const response = await request.get(path);
  expect(response.ok(), `GET ${path} → ${response.status()}`).toBeTruthy();
  const match = (await response.text()).match(/data-page="([^"]*)"/);
  if (!match) throw new Error(`data-page tidak ditemukan di ${path}`);
  const json = ENTITIES.reduce((text, [pattern, value]) => text.replace(pattern, value), match[1]);
  return (JSON.parse(json) as { props: T }).props;
}

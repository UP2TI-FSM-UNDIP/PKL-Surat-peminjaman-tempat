/**
 * JSON internal ber-session untuk widget interaktif (booking rules per tanggal,
 * availability batch). Data halaman tetap lewat props Inertia.
 */

let basePath = '';

/** Diisi sekali dari props awal Inertia (`app.basePath`). */
export function setBasePath(value: string): void {
  basePath = value.replace(/\/+$/, '');
}

/** Path aplikasi dengan prefix deploy, mis. `/peminjaman-ruang/peminjam`. */
export function appPath(path: string): string {
  return `${basePath}${path.startsWith('/') ? path : `/${path}`}`;
}

export class HttpError extends Error {
  constructor(
    public status: number,
    public data: { message?: string; errors?: Record<string, unknown> } | null,
  ) {
    super(data?.message ?? `HTTP ${status}`);
    this.name = 'HttpError';
  }
}

function xsrfToken(): string | null {
  const match = document.cookie.match(/(?:^|;\s*)XSRF-TOKEN=([^;]+)/);
  return match ? decodeURIComponent(match[1]) : null;
}

type Query = Record<string, string | number | boolean | null | undefined>;

export async function fetchJson<T>(
  path: string,
  options: { method?: 'GET' | 'POST'; query?: Query; body?: unknown; signal?: AbortSignal } = {},
): Promise<T> {
  const { method = 'GET', query, body, signal } = options;
  const params = new URLSearchParams();
  Object.entries(query ?? {}).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') params.set(key, String(value));
  });
  const url = appPath(path) + (params.size ? `?${params.toString()}` : '');

  const headers: Record<string, string> = {
    Accept: 'application/json',
    'X-Requested-With': 'XMLHttpRequest',
  };
  const token = xsrfToken();
  if (token) headers['X-XSRF-TOKEN'] = token;
  if (body !== undefined) headers['Content-Type'] = 'application/json';

  const response = await fetch(url, {
    method,
    headers,
    credentials: 'same-origin',
    body: body === undefined ? undefined : JSON.stringify(body),
    signal,
  });
  const data = await response.json().catch(() => null);

  if (!response.ok) throw new HttpError(response.status, data);
  return data as T;
}

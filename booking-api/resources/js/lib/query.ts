/**
 * Query string tanpa nilai kosong. Filter yang belum diisi tidak ikut ke URL,
 * sama seperti SPA (`?status=PENDING`, bukan `?search=&status=PENDING`).
 */
export function compactQuery<T extends Record<string, string | number>>(values: T): Partial<T> {
  return Object.fromEntries(Object.entries(values).filter(([, value]) => value !== '')) as Partial<T>;
}

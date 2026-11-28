import { AxiosError } from 'axios';
import { HttpError } from '@/lib/http';

type ApiErrorBody = {
  message?: string;
  errors?: Record<string, string[] | string>;
};

function body(err: unknown): ApiErrorBody | undefined {
  if (err instanceof HttpError) return (err.data ?? undefined) as ApiErrorBody | undefined;
  if (err instanceof AxiosError) return err.response?.data as ApiErrorBody | undefined;
  return undefined;
}

/** Status HTTP dari error request (undefined jika bukan error HTTP). */
export function getErrorStatus(err: unknown): number | undefined {
  if (err instanceof HttpError) return err.status;
  return err instanceof AxiosError ? err.response?.status : undefined;
}

/** Pesan dari backend (`message`), atau fallback. */
export function getErrorMessage(err: unknown, fallback: string): string {
  return body(err)?.message || fallback;
}

/** Gabungan pesan validasi Laravel (`errors`), atau null jika tidak ada. */
export function getValidationErrors(err: unknown): string | null {
  const errors = body(err)?.errors;
  return errors ? Object.values(errors).flat().join(', ') : null;
}

/** Request dibatalkan (AbortController / axios cancel). */
export function isCanceledError(err: unknown): boolean {
  return err instanceof Error && (err.name === 'AbortError' || err.name === 'CanceledError');
}

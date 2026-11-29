import { useEffect, useRef, useState } from 'react';
import { router } from '@inertiajs/react';
import { compactQuery } from '@/lib/query';
import { useDebounce } from './useDebounce';

/**
 * State filter yang disimpan di query string. Perubahan dikirim lewat
 * `router.get` (partial reload `only`) setelah debounce, tanpa menutup state halaman.
 */
export function useUrlFilters<T extends Record<string, string | number>>(initial: T, only: string[], delayMs = 300) {
  const [filters, setFilters] = useState<T>(initial);
  const debounced = useDebounce(filters, delayMs);
  const first = useRef(true);

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    router.get(window.location.pathname, compactQuery(debounced), {
      only,
      preserveState: true,
      preserveScroll: true,
      replace: true,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debounced]);

  const update = (patch: Partial<T>) => setFilters((current) => ({ ...current, ...patch }));

  return [filters, update, debounced] as const;
}

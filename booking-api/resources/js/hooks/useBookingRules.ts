import { useEffect, useState } from 'react';
import { fetchJson } from '@/lib/http';
import type { BookingRuleDate } from '@/types/reservation';

// Setara useQueries main: staleTime 5 menit, refetch saat dipasang/tab kembali aktif, dan
// invalidasi setelah kebijakan disimpan. Cache modul bertahan antar kunjungan Inertia.
export const BOOKING_RULES_STALE_TIME = 5 * 60 * 1000;

const cache = new Map<string, { data: BookingRuleDate; fetchedAt: number }>();
const inflight = new Map<string, Promise<BookingRuleDate>>();

function isStale(date: string): boolean {
  const entry = cache.get(date);
  return !entry || Date.now() - entry.fetchedAt >= BOOKING_RULES_STALE_TIME;
}

export function loadBookingRules(date: string): Promise<BookingRuleDate> {
  const entry = cache.get(date);
  if (entry && !isStale(date)) return Promise.resolve(entry.data);
  let request = inflight.get(date);
  if (!request) {
    request = fetchJson<{ data: BookingRuleDate }>('/booking-rules', { query: { date } })
      .then((response) => {
        cache.set(date, { data: response.data, fetchedAt: Date.now() });
        return response.data;
      })
      .finally(() => inflight.delete(date));
    inflight.set(date, request);
  }
  return request;
}

/** Tandai semua aturan basi agar pemakaian berikutnya mengambil ulang dari server. */
export function invalidateBookingRules(): void {
  cache.forEach((entry) => {
    entry.fetchedAt = 0;
  });
}

export function useBookingRules(dates: string[]) {
  const uniqueDates = [...new Set(dates.filter(Boolean))].sort();
  const key = uniqueDates.join(',');
  const [, setVersion] = useState(0);
  const [errors, setErrors] = useState<unknown[]>([]);

  useEffect(() => {
    let active = true;
    const refresh = () => {
      const stale = key.split(',').filter((date) => date && isStale(date));
      if (stale.length === 0) return;
      Promise.allSettled(stale.map(loadBookingRules)).then((results) => {
        if (!active) return;
        setErrors(results.flatMap((result) => (result.status === 'rejected' ? [result.reason] : [])));
        setVersion((value) => value + 1);
      });
    };
    const onVisible = () => {
      if (document.visibilityState === 'visible') refresh();
    };
    refresh();
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      active = false;
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [key]);

  const rulesByDate: Record<string, BookingRuleDate | undefined> = {};
  uniqueDates.forEach((date) => {
    rulesByDate[date] = cache.get(date)?.data;
  });

  return {
    rulesByDate,
    isLoading: uniqueDates.some((date) => !cache.has(date)) && errors.length === 0,
    errors,
  };
}

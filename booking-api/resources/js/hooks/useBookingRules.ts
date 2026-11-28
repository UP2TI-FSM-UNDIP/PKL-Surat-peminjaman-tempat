import { useEffect, useState } from 'react';
import { fetchJson } from '@/lib/http';
import type { BookingRuleDate } from '@/types/reservation';

// Aturan per tanggal jarang berubah; cache modul cukup selama halaman hidup.
const cache = new Map<string, BookingRuleDate>();
const inflight = new Map<string, Promise<BookingRuleDate>>();

function load(date: string): Promise<BookingRuleDate> {
  const cached = cache.get(date);
  if (cached) return Promise.resolve(cached);
  let request = inflight.get(date);
  if (!request) {
    request = fetchJson<{ data: BookingRuleDate }>('/booking-rules', { query: { date } })
      .then((response) => {
        cache.set(date, response.data);
        return response.data;
      })
      .finally(() => inflight.delete(date));
    inflight.set(date, request);
  }
  return request;
}

export function useBookingRules(dates: string[]) {
  const uniqueDates = [...new Set(dates.filter(Boolean))].sort();
  const key = uniqueDates.join(',');
  const [, setVersion] = useState(0);
  const [errors, setErrors] = useState<unknown[]>([]);

  useEffect(() => {
    let active = true;
    const missing = key.split(',').filter((date) => date && !cache.has(date));
    if (missing.length === 0) return;
    Promise.allSettled(missing.map(load)).then((results) => {
      if (!active) return;
      setErrors(results.flatMap((result) => (result.status === 'rejected' ? [result.reason] : [])));
      setVersion((value) => value + 1);
    });
    return () => {
      active = false;
    };
  }, [key]);

  const rulesByDate: Record<string, BookingRuleDate | undefined> = {};
  uniqueDates.forEach((date) => {
    rulesByDate[date] = cache.get(date);
  });

  return {
    rulesByDate,
    isLoading: uniqueDates.some((date) => !cache.has(date)) && errors.length === 0,
    errors,
  };
}

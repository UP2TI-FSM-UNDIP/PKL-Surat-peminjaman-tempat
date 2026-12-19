import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const fetchJson = vi.fn();
vi.mock('@/lib/http', () => ({ fetchJson: (...args: unknown[]) => fetchJson(...args) }));

const { BOOKING_RULES_STALE_TIME, invalidateBookingRules, loadBookingRules } = await import('./useBookingRules');

describe('loadBookingRules', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    fetchJson.mockImplementation(async () => ({ data: { date: '2027-01-04', fetched: fetchJson.mock.calls.length } }));
  });
  afterEach(() => {
    vi.useRealTimers();
    fetchJson.mockReset();
  });

  it('memakai cache selama 5 menit lalu mengambil ulang seperti staleTime main', async () => {
    await loadBookingRules('2027-01-04');
    await loadBookingRules('2027-01-04');
    expect(fetchJson).toHaveBeenCalledTimes(1);

    vi.advanceTimersByTime(BOOKING_RULES_STALE_TIME);
    await loadBookingRules('2027-01-04');
    expect(fetchJson).toHaveBeenCalledTimes(2);
  });

  it('mengambil ulang setelah kebijakan disimpan (invalidasi)', async () => {
    await loadBookingRules('2027-01-05');
    expect(fetchJson).toHaveBeenCalledTimes(1);

    invalidateBookingRules();
    const rules = await loadBookingRules('2027-01-05');
    expect(fetchJson).toHaveBeenCalledTimes(2);
    expect(rules).toMatchObject({ fetched: 2 });
  });
});

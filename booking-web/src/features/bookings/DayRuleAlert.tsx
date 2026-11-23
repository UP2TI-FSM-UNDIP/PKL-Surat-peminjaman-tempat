import { validateDayRule, validateSlotDay } from '@/lib/slotRules';
import type { BookingRuleDate, ReservationSlot } from '@/types/reservation';

export function DayRuleAlert({ slot, dayRule, expectedParticipants }: {
  slot: ReservationSlot;
  dayRule?: BookingRuleDate;
  expectedParticipants?: number | null;
}) {
  if (!dayRule) return null;
  const errors = slot.room_id > 0
    ? validateSlotDay(slot, dayRule, expectedParticipants)
    : validateDayRule(slot, dayRule);
  if (errors.length === 0) return null;
  return (
    <ul className="space-y-1 text-xs text-destructive">
      {errors.map((error) => <li key={error}>{error}</li>)}
    </ul>
  );
}

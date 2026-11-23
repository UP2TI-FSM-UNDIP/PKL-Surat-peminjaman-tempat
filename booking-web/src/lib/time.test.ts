import { describe, expect, it } from 'vitest';
import {
  addMinutes,
  clampTimeToRange,
  isHourDisabled,
  isMinuteDisabled,
  minutesToTime,
  timeRangeIsValid,
  timeToMinutes,
} from './time';

describe('time helpers', () => {
  it('parses valid HH:mm and rejects invalid values', () => {
    expect(timeToMinutes('09:00')).toBe(540);
    expect(timeToMinutes('9:05')).toBe(545);
    expect(timeToMinutes('23:59')).toBe(1439);
    expect(timeToMinutes('24:00')).toBeNull();
    expect(timeToMinutes('09:60')).toBeNull();
    expect(timeToMinutes('abc')).toBeNull();
  });

  it('formats and clamps minutes', () => {
    expect(minutesToTime(540)).toBe('09:00');
    expect(minutesToTime(1439)).toBe('23:59');
    expect(minutesToTime(-1)).toBe('00:00');
    expect(minutesToTime(2000)).toBe('23:59');
  });

  it('adds minutes across the day boundary', () => {
    expect(addMinutes('16:30', 1)).toBe('16:31');
    expect(addMinutes('23:59', 1)).toBe('23:59');
    expect(addMinutes('', 1)).toBe('');
  });

  it('validates and clamps ranges', () => {
    expect(timeRangeIsValid('09:00', '16:30')).toBe(true);
    expect(timeRangeIsValid('16:30', '09:00')).toBe(false);
    expect(clampTimeToRange('08:00', '09:00', '16:30')).toBe('09:00');
    expect(clampTimeToRange('17:00', '09:00', '16:30')).toBe('16:30');
    expect(clampTimeToRange('10:00', '09:00', '16:30')).toBe('10:00');
  });

  it('disables only hours fully outside the range', () => {
    expect(isHourDisabled(8, '09:00', '16:30')).toBe(true);
    expect(isHourDisabled(9, '09:00', '16:30')).toBe(false);
    expect(isHourDisabled(16, '09:00', '16:30')).toBe(false);
    expect(isHourDisabled(17, '09:00', '16:30')).toBe(true);
  });

  it('disables minutes outside the boundary hour', () => {
    expect(isMinuteDisabled(16, 30, '09:00', '16:30')).toBe(false);
    expect(isMinuteDisabled(16, 31, '09:00', '16:30')).toBe(true);
    expect(isMinuteDisabled(9, 0, '09:00', '16:30')).toBe(false);
    expect(isMinuteDisabled(8, 59, '09:00', '16:30')).toBe(true);
  });
});

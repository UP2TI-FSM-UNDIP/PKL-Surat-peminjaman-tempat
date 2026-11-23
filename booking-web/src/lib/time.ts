const TIME_PATTERN = /^(\d{1,2}):(\d{2})$/;

export function timeToMinutes(value: string): number | null {
  const match = TIME_PATTERN.exec(value.slice(0, 5).trim());
  if (!match) return null;

  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) return null;

  return hours * 60 + minutes;
}

export function minutesToTime(total: number): string {
  const clamped = Math.min(Math.max(Math.round(total), 0), 23 * 60 + 59);
  const hours = Math.floor(clamped / 60);
  const minutes = clamped % 60;

  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
}

export function addMinutes(value: string, delta: number): string {
  const minutes = timeToMinutes(value);
  if (minutes === null) return '';
  return minutesToTime(minutes + delta);
}

export function timeRangeIsValid(min?: string, max?: string): boolean {
  if (!min || !max) return true;
  const minMinutes = timeToMinutes(min);
  const maxMinutes = timeToMinutes(max);
  if (minMinutes === null || maxMinutes === null) return true;
  return minMinutes <= maxMinutes;
}

export function clampTimeToRange(
  value: string,
  min?: string,
  max?: string,
): string {
  const minutes = timeToMinutes(value);
  if (minutes === null) return value;

  const minMinutes = min ? timeToMinutes(min) : null;
  const maxMinutes = max ? timeToMinutes(max) : null;

  if (minMinutes !== null && minutes < minMinutes) {
    return minutesToTime(minMinutes);
  }
  if (maxMinutes !== null && minutes > maxMinutes) {
    return minutesToTime(maxMinutes);
  }

  return minutesToTime(minutes);
}

/** Jam dinonaktifkan hanya jika seluruh rentang jam itu di luar batas. */
export function isHourDisabled(
  hour: number,
  min?: string,
  max?: string,
): boolean {
  const minMinutes = min ? timeToMinutes(min) : null;
  const maxMinutes = max ? timeToMinutes(max) : null;
  const hourStart = hour * 60;
  const hourEnd = hourStart + 59;

  return (
    (minMinutes !== null && hourEnd < minMinutes) ||
    (maxMinutes !== null && hourStart > maxMinutes)
  );
}

/** Menit dinonaktifkan jika kombinasi jam + menit berada di luar batas. */
export function isMinuteDisabled(
  hour: number,
  minute: number,
  min?: string,
  max?: string,
): boolean {
  const minMinutes = min ? timeToMinutes(min) : null;
  const maxMinutes = max ? timeToMinutes(max) : null;
  const total = hour * 60 + minute;

  return (
    (minMinutes !== null && total < minMinutes) ||
    (maxMinutes !== null && total > maxMinutes)
  );
}

import { useEffect, useMemo, useState } from 'react';
import { ChevronDown, Clock } from 'lucide-react';
import WheelPicker, {
  type WheelColumn,
} from '@/components/kokonutui/wheel-picker';
import { Button } from '@/components/ui/button/button';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import {
  clampTimeToRange,
  isHourDisabled,
  isMinuteDisabled,
  timeRangeIsValid,
} from '@/lib/time';
import { cn } from '@/lib/utils';

interface TimePickerProps {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  onBlur?: () => void;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
  'aria-label'?: string;
  'aria-invalid'?: boolean;
  defaultValue?: string;
  clearable?: boolean;
  /** Batas bawah inklusif, format HH:mm. */
  minTime?: string;
  /** Batas atas inklusif, format HH:mm. */
  maxTime?: string;
}

const TIME_COLUMNS: WheelColumn[] = [
  {
    id: 'hour',
    label: 'Jam',
    loop: true,
    className: 'w-16',
    options: Array.from({ length: 24 }, (_, index) => {
      const value = String(index).padStart(2, '0');
      return { value, label: value };
    }),
  },
  {
    id: 'minute',
    label: 'Menit',
    loop: true,
    className: 'w-16',
    options: Array.from({ length: 60 }, (_, index) => {
      const value = String(index).padStart(2, '0');
      return { value, label: value };
    }),
  },
];

const parseTime = (value: string | undefined, fallback: string) => {
  const source = value?.slice(0, 5) || fallback;
  const [rawHour, rawMinute] = source.split(':');
  const hour = Number(rawHour);
  const minute = Number(rawMinute);

  return {
    hour: String(
      Number.isFinite(hour) ? Math.min(Math.max(hour, 0), 23) : 0,
    ).padStart(2, '0'),
    minute: String(
      Number.isFinite(minute) ? Math.min(Math.max(minute, 0), 59) : 0,
    ).padStart(2, '0'),
  };
};

export function TimePicker({
  id,
  value,
  onChange,
  onBlur,
  placeholder = 'Pilih jam',
  disabled,
  className,
  'aria-label': ariaLabel,
  'aria-invalid': ariaInvalid,
  defaultValue = '00:00',
  clearable = false,
  minTime,
  maxTime,
}: TimePickerProps) {
  const [open, setOpen] = useState(false);
  const selected = value ? parseTime(value, defaultValue) : undefined;
  const display = selected ? `${selected.hour}:${selected.minute}` : placeholder;
  const initial = parseTime(value, defaultValue);
  const rangeInvalid = !timeRangeIsValid(minTime, maxTime);
  const isDisabled = disabled || rangeInvalid;

  const columns = useMemo<WheelColumn[]>(
    () =>
      TIME_COLUMNS.map((column) => ({
        ...column,
        loop: !minTime && !maxTime,
        isOptionDisabled: (option, allValues) => {
          const hour =
            column.id === 'hour'
              ? Number(option.value)
              : Number(allValues.hour ?? 0);
          const minute =
            column.id === 'minute'
              ? Number(option.value)
              : Number(allValues.minute ?? 0);

          return column.id === 'hour'
            ? isHourDisabled(hour, minTime, maxTime)
            : isMinuteDisabled(hour, minute, minTime, maxTime);
        },
      })),
    [maxTime, minTime],
  );

  useEffect(() => {
    if (!value) return;
    const clamped = clampTimeToRange(value, minTime, maxTime);
    if (clamped !== value) onChange(clamped);
  }, [maxTime, minTime, onChange, value]);

  const rangeLabel =
    minTime || maxTime
      ? `${minTime ?? '00:00'}–${maxTime ?? '23:59'}`
      : null;

  return (
    <Popover
      open={open}
      onOpenChange={(nextOpen) => {
        setOpen(nextOpen);
        if (!nextOpen) onBlur?.();
      }}
    >
      <PopoverTrigger asChild>
        <Button
          id={id}
          type='button'
          variant='outline'
          disabled={isDisabled}
          aria-label={ariaLabel ? `${ariaLabel}: ${display}` : display}
          aria-invalid={ariaInvalid}
          className={cn(
            'w-full justify-start gap-2 font-normal tabular-nums',
            !selected && 'text-muted-foreground',
            className,
          )}
        >
          <Clock className='size-4 shrink-0 text-muted-foreground' />
          <span className='min-w-0 flex-1 truncate text-left'>{display}</span>
          <ChevronDown className='size-4 shrink-0 opacity-50' />
        </Button>
      </PopoverTrigger>
      <PopoverContent
        className='w-auto min-w-[190px] p-0'
        align='start'
      >
        <div className='p-2'>
          <WheelPicker
            columns={columns}
            value={selected}
            defaultValue={initial}
            onValueChange={(next) => {
              const candidate = `${next.hour}:${next.minute}`;
              onChange(clampTimeToRange(candidate, minTime, maxTime));
            }}
            label='Pemilih waktu'
            className='border-0 bg-transparent px-2'
          />
        </div>
        <div className='flex items-center justify-between gap-2 border-t p-2'>
          {clearable && value ? (
            <Button
              type='button'
              variant='ghost'
              size='sm'
              onClick={() => {
                onChange('');
                setOpen(false);
              }}
            >
              Kosongkan
            </Button>
          ) : (
            <span className='text-xs text-muted-foreground'>{rangeLabel}</span>
          )}
          <Button type='button' size='sm' onClick={() => setOpen(false)}>
            Selesai
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}

import { useState } from 'react';
import { format, isValid, parse } from 'date-fns';
import { id as localeId } from 'date-fns/locale';
import { CalendarDays, ChevronDown } from 'lucide-react';
import type { Matcher } from 'react-day-picker';
import { Button } from '@/components/ui/button/button';
import { Calendar } from '@/components/ui/calendar';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import { formatDateId } from '@/lib/date';
import { cn } from '@/lib/utils';

interface DatePickerProps {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  onBlur?: () => void;
  placeholder?: string;
  disabled?: boolean;
  isDateDisabled?: (date: Date) => boolean;
  className?: string;
  'aria-label'?: string;
  'aria-invalid'?: boolean;
  min?: string;
  max?: string;
}

const parseIsoDate = (value?: string) => {
  if (!value) return undefined;
  const date = parse(value, 'yyyy-MM-dd', new Date());
  return isValid(date) ? date : undefined;
};

export function DatePicker({
  id,
  value,
  onChange,
  onBlur,
  placeholder = 'Pilih tanggal',
  disabled,
  isDateDisabled,
  className,
  'aria-label': ariaLabel,
  'aria-invalid': ariaInvalid,
  min,
  max,
}: DatePickerProps) {
  const [open, setOpen] = useState(false);
  const selected = parseIsoDate(value);
  const minDate = parseIsoDate(min);
  const maxDate = parseIsoDate(max);
  const matchers: Matcher[] = [];

  if (minDate) matchers.push({ before: minDate });
  if (maxDate) matchers.push({ after: maxDate });
  if (isDateDisabled) matchers.push(isDateDisabled);

  const display = selected ? formatDateId(selected) : placeholder;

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
          disabled={disabled}
          aria-label={ariaLabel ? `${ariaLabel}: ${display}` : display}
          aria-invalid={ariaInvalid}
          className={cn(
            'w-full justify-start gap-2 font-normal',
            !selected && 'text-muted-foreground',
            className,
          )}
        >
          <CalendarDays className='size-4 shrink-0 text-muted-foreground' />
          <span className='min-w-0 flex-1 truncate text-left'>{display}</span>
          <ChevronDown className='size-4 shrink-0 opacity-50' />
        </Button>
      </PopoverTrigger>
      <PopoverContent className='w-auto p-0' align='start'>
        <Calendar
          mode='single'
          required
          selected={selected}
          defaultMonth={selected}
          locale={localeId}
          weekStartsOn={1}
          disabled={matchers.length > 0 ? matchers : undefined}
          labels={{
            labelNext: () => 'Bulan berikutnya',
            labelPrevious: () => 'Bulan sebelumnya',
          }}
          onSelect={(date) => {
            if (!date) return;
            onChange(format(date, 'yyyy-MM-dd'));
            setOpen(false);
          }}
        />
      </PopoverContent>
    </Popover>
  );
}

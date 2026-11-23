import { useMemo, useState } from 'react';
import { Check, ChevronsUpDown } from 'lucide-react';
import { Button } from '@/components/ui/button/button';
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import { cn } from '@/lib/utils';
import type { Room } from '@/services/room.service';
import { RoomLabel } from './RoomLabel';
import {
  groupRoomsByBuilding,
  roomNameLabel,
  roomSearchValue,
} from './roomDisplay';

interface RoomComboboxProps {
  rooms: Room[];
  value?: number | null;
  onChange: (roomId: number) => void;
  placeholder?: string;
  ariaLabel?: string;
  id?: string;
  disabled?: boolean;
  className?: string;
}

export function RoomCombobox({
  rooms,
  value,
  onChange,
  placeholder = 'Pilih ruang',
  ariaLabel = 'Ruang',
  id,
  disabled,
  className,
}: RoomComboboxProps) {
  const [open, setOpen] = useState(false);
  const groups = useMemo(() => groupRoomsByBuilding(rooms), [rooms]);
  const selected = rooms.find((room) => room.id === value) ?? null;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          id={id}
          type='button'
          variant='outline'
          role='combobox'
          aria-expanded={open}
          aria-label={ariaLabel}
          disabled={disabled}
          className={cn('h-9 w-full justify-between font-normal', className)}
        >
          {selected ? (
            <RoomLabel room={selected} secondary={roomNameLabel(selected)} />
          ) : (
            <span className='text-muted-foreground'>{placeholder}</span>
          )}
          <ChevronsUpDown className='size-4 shrink-0 opacity-50' />
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align='start'
        className='w-(--radix-popover-trigger-width) overflow-hidden p-0'
      >
        <Command>
          <CommandInput placeholder='Cari kode, nama, atau gedung...' />
          <CommandList>
            <CommandEmpty>Ruang tidak ditemukan.</CommandEmpty>
            {groups.map((group) => (
              <CommandGroup key={group.building || 'other'} heading={group.label}>
                {group.rooms.map((room) => (
                  <CommandItem
                    key={room.id}
                    value={roomSearchValue(room)}
                    onSelect={() => {
                      onChange(room.id);
                      setOpen(false);
                    }}
                  >
                    <Check
                      className={cn(
                        'size-4',
                        selected?.id === room.id ? 'opacity-100' : 'opacity-0',
                      )}
                    />
                    <RoomLabel
                      room={room}
                      secondary={roomNameLabel(room)}
                      className='flex-1'
                    />
                  </CommandItem>
                ))}
              </CommandGroup>
            ))}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}

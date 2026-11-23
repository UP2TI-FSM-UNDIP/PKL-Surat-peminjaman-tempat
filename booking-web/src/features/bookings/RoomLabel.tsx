import { cn } from '@/lib/utils';
import type { Room } from '@/services/room.service';

/**
 * Kode ruang tampil sebagai chip monospace, nama ruang sebagai teks sekunder.
 * Dipakai di combobox dan ringkasan agar keduanya terbaca sama.
 */
export function RoomLabel({
  room,
  secondary,
  className,
}: {
  room: Pick<Room, 'code'>;
  secondary?: string | null;
  className?: string;
}) {
  return (
    <span className={cn('flex min-w-0 items-center gap-2 text-left', className)}>
      <span className='shrink-0 rounded-sm bg-muted px-1.5 py-0.5 font-mono text-[11px] font-semibold tabular-nums text-foreground'>
        {room.code}
      </span>
      {secondary && (
        <span className='truncate text-muted-foreground'>{secondary}</span>
      )}
    </span>
  );
}

import { Eye, Pencil, Trash2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import type { Room } from '@/types/room';

interface Props {
  rooms: Room[];
  emptyMessage: string;
  onDetail: (room: Room) => void;
  onEdit: (room: Room) => void;
  onDelete: (room: Room) => void;
}

const STATUS = {
  ACTIVE: ['Aktif', 'bg-green-100 text-green-800'],
  MAINTENANCE: ['Maintenance', 'bg-yellow-100 text-yellow-800'],
  INACTIVE: ['Nonaktif', 'bg-gray-100 text-gray-800'],
} as const;

const cell = 'py-2 text-xs sm:py-3 sm:text-sm';

export function RoomTable({ rooms, emptyMessage, onDetail, onEdit, onDelete }: Props) {
  return (
    <Table className="w-full min-w-[640px]">
      <TableHeader>
        <TableRow>
          <TableHead className="w-12 px-2 text-center text-xs sm:text-sm">No</TableHead>
          <TableHead className="min-w-20 px-2 text-xs sm:text-sm">Kode</TableHead>
          <TableHead className="min-w-30 px-2 text-xs sm:text-sm">Nama Ruangan</TableHead>
          <TableHead className="w-20 px-2 text-xs sm:text-sm">Kapasitas</TableHead>
          <TableHead className="hidden min-w-25 px-2 text-xs sm:text-sm lg:table-cell">Fasilitas</TableHead>
          <TableHead className="w-24 px-2 text-xs sm:text-sm">Status</TableHead>
          <TableHead className="w-28 px-2 text-xs sm:text-sm">Weekday</TableHead>
          <TableHead className="w-24 px-2 text-center text-xs sm:text-sm">Aksi</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {rooms.length === 0 ? (
          <TableRow>
            <TableCell colSpan={8} className="h-32 text-center text-gray-500">
              {emptyMessage}
            </TableCell>
          </TableRow>
        ) : (
          rooms.map((room, index) => {
            const [label, badge] = STATUS[room.status] ?? STATUS.INACTIVE;
            return (
              <TableRow key={room.id}>
                <TableCell className={`text-center font-medium ${cell}`}>{index + 1}</TableCell>
                <TableCell className={cell}>{room.code}</TableCell>
                <TableCell className={`min-w-[200px] whitespace-normal font-medium text-gray-900 ${cell}`}>{room.name}</TableCell>
                <TableCell className={cell}>{room.capacity || '-'}</TableCell>
                <TableCell className={`hidden md:table-cell ${cell}`}>
                  {Array.isArray(room.facilities) && room.facilities.length > 0 ? room.facilities.join(', ') : '-'}
                </TableCell>
                <TableCell className={cell}>
                  <span className={`inline-flex items-center rounded-full px-1.5 py-0.5 text-[10px] font-medium sm:px-2.5 sm:text-xs ${badge}`}>{label}</span>
                </TableCell>
                <TableCell className={cell}>
                  {room.status !== 'ACTIVE' ? (
                    <Badge variant="secondary">Nonaktif</Badge>
                  ) : room.is_bookable_weekday ? (
                    <Badge variant="success">Weekday</Badge>
                  ) : (
                    <Badge variant="outline">Akhir pekan</Badge>
                  )}
                </TableCell>
                <TableCell className="py-2 sm:py-3">
                  <div className="flex items-center justify-center gap-1 sm:gap-2">
                    <Button variant="ghost" size="sm" onClick={() => onDetail(room)} className="h-6 w-6 p-0 sm:h-8 sm:w-8">
                      <Eye className="h-3 w-3 sm:h-4 sm:w-4" />
                    </Button>
                    <Button variant="ghost" size="sm" onClick={() => onEdit(room)} className="h-6 w-6 p-0 sm:h-8 sm:w-8">
                      <Pencil className="h-3 w-3 sm:h-4 sm:w-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => onDelete(room)}
                      className="h-6 w-6 p-0 text-red-600 hover:bg-red-50 hover:text-red-700 sm:h-8 sm:w-8"
                    >
                      <Trash2 className="h-3 w-3 sm:h-4 sm:w-4" />
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            );
          })
        )}
      </TableBody>
    </Table>
  );
}

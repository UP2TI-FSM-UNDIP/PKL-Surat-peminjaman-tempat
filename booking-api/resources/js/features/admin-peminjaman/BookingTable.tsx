import { Eye } from 'lucide-react';
import { formatTimeRange } from '@/lib/date';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Button } from '@/components/ui/button/button';
import type { AdminBooking } from '@/types/admin';
import { BookingStatusBadge } from './BookingStatusBadge';

interface Props {
  bookings: AdminBooking[];
  onDetail: (booking: AdminBooking) => void;
  search: string;
  statusFilter: string;
}

const cell = 'px-1 py-1.5 text-[10px] sm:px-4 sm:py-3 md:text-sm';

export function BookingTable({ bookings, onDetail, search, statusFilter }: Props) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead className={`w-8 text-center sm:w-12.5 ${cell}`}>No</TableHead>
          <TableHead className={cell}>Kode Unit</TableHead>
          <TableHead className={cell}>Nama Peminjam</TableHead>
          <TableHead className={`hidden sm:table-cell ${cell}`}>Ruangan</TableHead>
          <TableHead className={`hidden md:table-cell ${cell}`}>Tanggal</TableHead>
          <TableHead className={`hidden lg:table-cell ${cell}`}>Waktu</TableHead>
          <TableHead className={cell}>Status</TableHead>
          <TableHead className={`w-20 text-center sm:w-auto ${cell}`}>Aksi</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {bookings.length === 0 ? (
          <TableRow>
            <TableCell colSpan={8} className="h-32 text-center text-gray-500">
              {search || statusFilter !== 'ALL' ? 'Tidak ada peminjaman yang sesuai dengan filter' : 'Belum ada data peminjaman'}
            </TableCell>
          </TableRow>
        ) : (
          bookings.map((item, index) => {
            const room = item.room?.code || item.room?.name || '-';
            return (
              <TableRow key={item.id}>
                <TableCell className={`text-center font-medium ${cell}`}>{index + 1}</TableCell>
                <TableCell className={`text-gray-500 ${cell}`}>{item.booked_by_user?.unit_code || '-'}</TableCell>
                <TableCell className={`font-medium text-gray-900 ${cell}`}>
                  <div>{item.booked_by_user?.name || '-'}</div>
                  <div className="mt-0.5 line-clamp-1 text-[10px] text-gray-500 sm:hidden">{room}</div>
                </TableCell>
                <TableCell className={`hidden text-gray-500 sm:table-cell ${cell}`}>{room}</TableCell>
                <TableCell className={`hidden text-gray-500 md:table-cell ${cell}`}>
                  {new Date(item.booking_date).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })}
                </TableCell>
                <TableCell className={`hidden text-gray-500 lg:table-cell ${cell}`}>{formatTimeRange(item.start_time, item.end_time)}</TableCell>
                <TableCell className={cell}>
                  <BookingStatusBadge status={item.status} />
                </TableCell>
                <TableCell className="px-1 py-1.5 sm:px-4 sm:py-3">
                  <div className="flex items-center justify-center gap-1 sm:gap-2">
                    <Button variant="ghost" size="sm" onClick={() => onDetail(item)} className="h-6 w-6 p-0 sm:h-8 sm:w-8" title="Lihat Detail">
                      <Eye className="h-3.5 w-3.5 md:h-4 md:w-4" />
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

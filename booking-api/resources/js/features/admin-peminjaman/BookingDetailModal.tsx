import { formatTimeRange } from '@/lib/date';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import type { AdminBooking } from '@/types/admin';
import { BookingStatusBadge } from './BookingStatusBadge';

interface Props {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  booking: AdminBooking | null;
}

export function BookingDetailModal({ isOpen, onOpenChange, booking }: Props) {
  if (!booking) return null;

  const rows: Array<[string, string]> = [
    ['Ruangan', booking.room?.code || booking.room?.name || '-'],
    ['Kode Unit', booking.booked_by_user?.unit_code || '-'],
    ['Nama Peminjam', booking.booked_by_user?.name || '-'],
    [
      'Tanggal',
      new Date(booking.booking_date).toLocaleDateString('id-ID', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' }),
    ],
    ['Waktu', formatTimeRange(booking.start_time, booking.end_time)],
    ['Keperluan', booking.purpose || '-'],
  ];
  if (booking.document) rows.push(['Dokumen', booking.document.title || '-']);

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-125">
        <DialogHeader>
          <DialogTitle>Detail Peminjaman</DialogTitle>
          <DialogDescription>Informasi lengkap tentang peminjaman ruangan</DialogDescription>
        </DialogHeader>
        <div className="space-y-4 py-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <p className="text-sm font-medium text-gray-500">Status</p>
              <BookingStatusBadge status={booking.status} />
            </div>
          </div>
          {rows.map(([label, value]) => (
            <div key={label}>
              <p className="text-sm font-medium text-gray-500">{label}</p>
              <p className="text-sm text-gray-900">{value}</p>
            </div>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}

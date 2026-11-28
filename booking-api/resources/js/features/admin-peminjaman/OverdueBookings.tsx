import { useState } from 'react';
import { router } from '@inertiajs/react';
import { Button } from '@/components/ui/button/button';
import { appPath } from '@/lib/http';
import type { AdminBooking } from '@/types/admin';

/** Booking APPROVED yang tanggalnya sudah lewat, dengan aksi "Selesaikan". */
export function OverdueBookings({ bookings }: { bookings: AdminBooking[] }) {
  const [pending, setPending] = useState(false);
  if (bookings.length === 0) return null;

  const complete = (id: number) =>
    router.post(appPath(`/admin/peminjaman/${id}/complete`), {}, {
      preserveScroll: true,
      onStart: () => setPending(true),
      onFinish: () => setPending(false),
    });

  return (
    <div className="mb-4 rounded-lg border border-amber-200 bg-amber-50 p-3 sm:mb-6 sm:p-4">
      <p className="text-sm font-semibold text-amber-900">Booking lewat waktu</p>
      <p className="mb-3 text-xs text-amber-800">Booking berikut sudah melewati tanggal pelaksanaan dan masih berstatus Approved.</p>
      <ul className="space-y-2">
        {bookings.map((booking) => (
          <li key={booking.id} className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-amber-200 bg-white px-3 py-2">
            <span className="text-xs text-gray-700 sm:text-sm">
              {booking.room?.code || booking.room?.name || '-'} ·{' '}
              {new Date(booking.booking_date).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })} ·{' '}
              {booking.booked_by_user?.name || '-'}
            </span>
            <Button size="sm" variant="outline" onClick={() => complete(booking.id)} disabled={pending}>
              Selesaikan
            </Button>
          </li>
        ))}
      </ul>
    </div>
  );
}

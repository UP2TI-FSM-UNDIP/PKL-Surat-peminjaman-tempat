import { appPath } from '@/lib/http';

/** QR bukti peminjaman dari route web ber-session (cookie ikut terkirim). */
export function BookingQr({ bookingId, label = 'bukti peminjaman' }: { bookingId: number; label?: string }) {
  return (
    <img
      src={appPath(`/room-bookings/${bookingId}/qrcode`)}
      alt={`QR ${label}`}
      className="size-28 rounded-md bg-white p-1"
    />
  );
}

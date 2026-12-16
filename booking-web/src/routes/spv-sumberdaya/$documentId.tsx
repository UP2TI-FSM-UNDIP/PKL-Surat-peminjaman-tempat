import { createFileRoute } from '@tanstack/react-router';
import { ApprovalDetailPage } from '@/features/approvals/ApprovalDetailPage';
import { CancelApprovedAction } from '@/features/approvals/CancelApprovedAction';
import { detailPanel as panel } from '@/features/bookings/ReservationDetail';
import type { RoomBookingSummary } from '@/types/reservation';

/** Sama dengan aturan backend: belum ada yang selesai dan jadwal pertama belum dimulai (WIB). */
function isCancellable(bookings: RoomBookingSummary[] = []) {
  if (bookings.some((booking) => booking.status === 'COMPLETED')) return false;
  const starts = bookings
    .filter((booking) => booking.status === 'PENDING' || booking.status === 'APPROVED')
    .map((booking) => {
      // booking_date bisa berupa ISO UTC (mis. 2026-11-05T17:00:00Z untuk 6 Nov WIB).
      const date = new Date(booking.booking_date).toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' });
      return new Date(`${date}T${booking.start_time.slice(0, 5)}:00+07:00`).getTime();
    });
  return starts.length > 0 && Date.now() < Math.min(...starts);
}

export const Route = createFileRoute('/spv-sumberdaya/$documentId')({
  component: function SpvSumberdayaDetail() {
    const { documentId } = Route.useParams();
    return (
      <ApprovalDetailPage
        documentId={documentId}
        basePath="/spv-sumberdaya"
        backLabel="Batalkan Peminjaman"
        renderAction={(document, onDone) => document.status === 'APPROVED' && isCancellable(document.room_bookings) && (
          <section className={panel}>
            <h2 className="font-semibold tracking-tight text-[0.9375rem]">Pembatalan</h2>
            <p className="mt-1 mb-4 text-[0.8125rem] text-muted-foreground">Batalkan peminjaman yang sudah disetujui dan belum dimulai.</p>
            <CancelApprovedAction documentId={documentId} onDone={onDone} />
          </section>
        )}
      />
    );
  },
});

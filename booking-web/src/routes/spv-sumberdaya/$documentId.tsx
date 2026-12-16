import { createFileRoute } from '@tanstack/react-router';
import { ApprovalDetailPage } from '@/features/approvals/ApprovalDetailPage';
import { CancelApprovedAction } from '@/features/approvals/CancelApprovedAction';
import { detailPanel as panel } from '@/features/bookings/ReservationDetail';

export const Route = createFileRoute('/spv-sumberdaya/$documentId')({
  component: function SpvSumberdayaDetail() {
    const { documentId } = Route.useParams();
    return (
      <ApprovalDetailPage
        documentId={documentId}
        basePath="/spv-sumberdaya"
        backLabel="Batalkan Peminjaman"
        renderAction={(document, onDone) => document.status === 'APPROVED' && (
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

import type { ReactNode } from 'react';
import { authStorage } from '@/lib/authStorage';
import { useQuery } from '@tanstack/react-query';
import { Link, useNavigate } from '@tanstack/react-router';
import { ChevronLeft } from 'lucide-react';
import { documentService } from '@/services/document.service';
import { reservationService } from '@/services/reservation.service';
import { DocumentStatusBadge } from '@/components/DocumentStatusBadge';
import { DocumentTimeline } from '@/components/common/DocumentTimeline';
import { Skeleton } from '@/components/ui/skeleton';
import { formatDateShort } from '@/lib/date';
import { ReservationDetail, detailPanel as panel } from '@/features/bookings/ReservationDetail';
import { ApprovalActions } from './ApprovalActions';
import type { ApprovalBase } from './routes';

type DetailDocument = Awaited<ReturnType<typeof documentService.getDocument>>;

export function ApprovalDetailPage({
  documentId,
  basePath,
  backLabel = 'Antrean persetujuan',
  renderAction,
}: {
  documentId: string;
  basePath: ApprovalBase;
  backLabel?: string;
  /** Ganti panel keputusan default (setujui/revisi/tolak); kembalikan null untuk menyembunyikan. */
  renderAction?: (document: DetailDocument, onDone: () => void) => ReactNode;
}) {
  const navigate = useNavigate();
  const documentQuery = useQuery({ queryKey: ['document', documentId], queryFn: () => documentService.getDocument(documentId) });
  const summaryQuery = useQuery({ queryKey: ['reservation-summary', documentId], queryFn: () => reservationService.summary(documentId) });

  if (documentQuery.isLoading || summaryQuery.isLoading) {
    return (
      <div className="mx-auto max-w-5xl space-y-4">
        <Skeleton className="h-8 w-64 rounded-full" />
        <Skeleton className="h-64 w-full rounded-2xl" />
      </div>
    );
  }
  if (!documentQuery.data || !summaryQuery.data) return <p className="text-muted-foreground">Dokumen tidak ditemukan.</p>;

  const document = documentQuery.data;
  const currentUserId = Number(authStorage.getItem('userId'));
  const firstSlot = summaryQuery.data.slots[0];
  const onDone = () => navigate({ to: basePath });
  const decision = renderAction
    ? renderAction(document, onDone)
    : document.status === 'IN_PROGRESS' && document.current_holder_id === currentUserId && (
      <section className={panel}>
        <h2 className="font-semibold tracking-tight text-[0.9375rem]">Keputusan Anda</h2>
        <p className="mt-1 mb-4 text-[0.8125rem] text-muted-foreground">Pengajuan ini menunggu persetujuan Anda.</p>
        <ApprovalActions documentId={documentId} onDone={onDone} />
      </section>
    );
  const canAct = Boolean(decision);

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-3 sm:gap-4">
      <div className="space-y-1.5">
        <Link to={basePath} className="-ml-1 inline-flex items-center gap-0.5 text-[0.8125rem] font-medium text-primary hover:underline">
          <ChevronLeft className="size-4" /> {backLabel}
        </Link>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 space-y-1">
            <h1 className="font-semibold leading-snug tracking-tight text-foreground text-2xl">
              {document.content?.event_name || document.content?.purpose || document.title}
            </h1>
            <p className="text-muted-foreground text-[0.875rem]">
              {document.creator?.name ?? '—'}
              {firstSlot && <> · {formatDateShort(firstSlot.booking_date)}</>}
              {summaryQuery.data.slots.length > 1 && <> · {summaryQuery.data.slots.length} slot</>}
            </p>
          </div>
          <DocumentStatusBadge doc={document} />
        </div>
      </div>

      {/* Layar sempit (mis. split screen): keputusan di atas detail agar tidak tenggelam di bawah. */}
      {canAct && <div className="lg:hidden">{decision}</div>}

      <div className="grid grid-cols-[minmax(0,1fr)] gap-3 sm:gap-4 lg:grid-cols-[minmax(0,1fr)_320px] lg:items-start">
        <ReservationDetail document={document} summary={summaryQuery.data} />

        <div className="flex flex-col gap-3 sm:gap-4 lg:sticky lg:top-24">
          {canAct && <div className="hidden lg:block">{decision}</div>}
          <section className={panel}>
            <h2 className="mb-4 font-semibold tracking-tight text-[0.9375rem]">Riwayat & alur</h2>
            <DocumentTimeline document={document} />
          </section>
        </div>
      </div>
    </div>
  );
}

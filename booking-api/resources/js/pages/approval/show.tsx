import { Link } from '@inertiajs/react';
import { ChevronLeft } from 'lucide-react';
import RoleLayout from '@/layouts/RoleLayout';
import { appPath } from '@/lib/http';
import { formatDateShort } from '@/lib/date';
import { useAuthUser } from '@/hooks/use-auth';
import { documentKey, type Document } from '@/types/document';
import type { ReservationContent, ReservationSummary } from '@/types/reservation';
import { DocumentStatusBadge } from '@/components/DocumentStatusBadge';
import { DocumentTimeline } from '@/components/common/DocumentTimeline';
import { ReservationDetail, detailPanel as panel } from '@/features/bookings/ReservationDetail';
import { ApprovalActions } from '@/features/approvals/ApprovalActions';

interface Props {
  basePath: string;
  document: Document<ReservationContent>;
  summary: ReservationSummary;
}

export default function ApprovalDetailPage({ basePath, document, summary }: Props) {
  const user = useAuthUser();
  const canAct = document.status === 'IN_PROGRESS' && document.current_holder_id === user?.id;
  const firstSlot = summary.slots[0];

  return (
    <RoleLayout>
    <div className="mx-auto flex max-w-6xl flex-col gap-3 sm:gap-4">
      <div className="space-y-1.5">
        <Link href={appPath(basePath)} className="-ml-1 inline-flex items-center gap-0.5 text-[13px] font-medium text-primary hover:underline">
          <ChevronLeft className="size-4" /> Antrean persetujuan
        </Link>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 space-y-1">
            <h1 className="text-[17px] font-semibold leading-snug tracking-tight text-foreground sm:text-2xl">
              {document.content?.event_name || document.content?.purpose || document.title}
            </h1>
            <p className="text-[13px] text-muted-foreground sm:text-[14px]">
              {document.creator?.name ?? '—'}
              {firstSlot && <> · {formatDateShort(firstSlot.booking_date)}</>}
              {summary.slots.length > 1 && <> · {summary.slots.length} slot</>}
            </p>
          </div>
          <DocumentStatusBadge doc={document} />
        </div>
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-3 sm:gap-4 lg:grid-cols-[minmax(0,1fr)_320px] lg:items-start">
        <ReservationDetail document={document} summary={summary} />

        <div className="flex flex-col gap-3 sm:gap-4 lg:sticky lg:top-24">
          {canAct && (
            <section className={panel}>
              <h2 className="text-[14px] font-semibold tracking-tight sm:text-[15px]">Keputusan Anda</h2>
              <p className="mt-1 mb-4 text-[13px] text-muted-foreground">Pengajuan ini menunggu persetujuan Anda.</p>
              <ApprovalActions basePath={basePath} documentId={documentKey(document)} />
            </section>
          )}
          <section className={panel}>
            <h2 className="mb-4 text-[14px] font-semibold tracking-tight sm:text-[15px]">Riwayat & alur</h2>
            <DocumentTimeline document={document} />
          </section>
        </div>
      </div>
    </div>
    </RoleLayout>
  );
}

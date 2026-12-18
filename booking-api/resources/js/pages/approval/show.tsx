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
import { CancelApprovedAction } from '@/features/approvals/CancelApprovedAction';

interface Props {
  basePath: string;
  document: Document<ReservationContent>;
  summary: ReservationSummary;
  /** Hanya dari `CancellationController@show`: SPV Sumber Daya boleh membatalkan. */
  cancellable?: boolean;
}

export default function ApprovalDetailPage({ basePath, document, summary, cancellable }: Props) {
  const user = useAuthUser();
  const firstSlot = summary.slots[0];
  const isCancellation = cancellable !== undefined;
  const decision = isCancellation
    ? cancellable && (
      <section className={panel}>
        <h2 className="font-semibold tracking-tight text-[0.9375rem]">Pembatalan</h2>
        <p className="mt-1 mb-4 text-[0.8125rem] text-muted-foreground">Batalkan peminjaman yang sudah disetujui dan belum dimulai.</p>
        <CancelApprovedAction documentId={documentKey(document)} />
      </section>
    )
    : document.status === 'IN_PROGRESS' && document.current_holder_id === user?.id && (
      <section className={panel}>
        <h2 className="font-semibold tracking-tight text-[0.9375rem]">Keputusan Anda</h2>
        <p className="mt-1 mb-4 text-[0.8125rem] text-muted-foreground">Pengajuan ini menunggu persetujuan Anda.</p>
        <ApprovalActions basePath={basePath} documentId={documentKey(document)} />
      </section>
    );

  return (
    <RoleLayout>
    <div className="mx-auto flex max-w-6xl flex-col gap-3 sm:gap-4">
      <div className="space-y-1.5">
        <Link href={appPath(basePath)} className="-ml-1 inline-flex items-center gap-0.5 text-[0.8125rem] font-medium text-primary hover:underline">
          <ChevronLeft className="size-4" /> {isCancellation ? 'Batalkan Peminjaman' : 'Antrean persetujuan'}
        </Link>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 space-y-1">
            <h1 className="font-semibold leading-snug tracking-tight text-foreground text-2xl">
              {document.content?.event_name || document.content?.purpose || document.title}
            </h1>
            <p className="text-muted-foreground text-[0.875rem]">
              {document.creator?.name ?? '—'}
              {firstSlot && <> · {formatDateShort(firstSlot.booking_date)}</>}
              {summary.slots.length > 1 && <> · {summary.slots.length} slot</>}
            </p>
          </div>
          <DocumentStatusBadge doc={document} />
        </div>
      </div>

      {/* Layar sempit (mis. split screen): keputusan di atas detail agar tidak tenggelam di bawah. */}
      {decision && <div className="lg:hidden">{decision}</div>}

      <div className="grid grid-cols-[minmax(0,1fr)] gap-3 sm:gap-4 lg:grid-cols-[minmax(0,1fr)_320px] lg:items-start">
        <ReservationDetail document={document} summary={summary} />

        <div className="flex flex-col gap-3 sm:gap-4 lg:sticky lg:top-24">
          {decision && <div className="hidden lg:block">{decision}</div>}
          <section className={panel}>
            <h2 className="mb-4 font-semibold tracking-tight text-[0.9375rem]">Riwayat & alur</h2>
            <DocumentTimeline document={document} />
          </section>
        </div>
      </div>
    </div>
    </RoleLayout>
  );
}

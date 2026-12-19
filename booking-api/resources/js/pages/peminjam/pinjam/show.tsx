import { DocumentTimeline } from '@/components/common/DocumentTimeline';
import { useState } from 'react';
import { Link, router } from '@inertiajs/react';
import RoleLayout from '@/layouts/RoleLayout';
import { appPath } from '@/lib/http';
import { documentKey, type Document } from '@/types/document';
import type { ReservationContent, ReservationSummary } from '@/types/reservation';
import { Button } from '@/components/ui/button/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { DocumentStatusBadge } from '@/components/DocumentStatusBadge';
import { ReservationDetail, detailPanel } from '@/features/bookings/ReservationDetail';
import { formatDateShort } from '@/lib/date';
import { ChevronLeft } from 'lucide-react';
import { BookingQr } from '@/features/bookings/BookingQr';
import { toast } from 'sonner';

interface Props {
  document: Document<ReservationContent>;
  summary: ReservationSummary;
}

export default function DetailPage({ document, summary }: Props) {
  const documentId = documentKey(document);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [cancelling, setCancelling] = useState(false);

  const cancel = () =>
    router.post(appPath(`/peminjam/pinjam/${documentId}/cancel`), { reason: reason.trim() || null }, {
      preserveScroll: true,
      onStart: () => setCancelling(true),
      onFinish: () => setCancelling(false),
      onSuccess: () => setCancelOpen(false),
      onError: (errors) => {
        setCancelOpen(false);
        toast.error(Object.values(errors)[0] || 'Gagal membatalkan reservasi.');
      },
    });

  const terminalReason = [...(document.logs ?? [])]
    .reverse()
    .find((log) => ['REJECTED', 'CANCELLED', 'EXPIRED'].includes(log.action))?.note;

  const editable = document.status === 'DRAFT' || document.status === 'REVISION';
  const canCancel = ['DRAFT', 'REVISION', 'IN_PROGRESS'].includes(document.status);
  const approvedBookings = document.status === 'APPROVED' ? document.room_bookings ?? [] : [];
  const slotLabel = (booking: { room_id: number; booking_date: string }) => {
    const slot = summary.slots.find((s) => s.room_id === booking.room_id && s.booking_date === booking.booking_date);
    return `${slot?.room_code ?? slot?.room_name ?? 'Ruang'} · ${formatDateShort(booking.booking_date)}`;
  };

  return (
    <RoleLayout>
    <div className="mx-auto flex max-w-6xl flex-col gap-3 sm:gap-4">
      <div>
        <Link href={appPath('/peminjam/pinjam')} className="-ml-1 inline-flex items-center gap-0.5 text-[0.8125rem] font-medium text-primary hover:underline">
          <ChevronLeft className="size-4" /> Pengajuan saya
        </Link>
        <h1 className="mt-1 font-semibold leading-snug tracking-tight text-2xl">
          {document.content?.event_name || document.content?.purpose || document.title}
        </h1>
        <div className="mt-1.5"><DocumentStatusBadge doc={document} /></div>
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-3 sm:gap-4 lg:grid-cols-[minmax(0,1fr)_320px] lg:items-start">
        <div className="order-2 min-w-0 lg:order-1"><ReservationDetail document={document} summary={summary} /></div>

        <div className="order-1 flex flex-col gap-3 sm:gap-4 lg:sticky lg:top-24 lg:order-2">
          {(editable || canCancel || document.status !== 'IN_PROGRESS') && (
            <section className="lg:rounded-2xl lg:border lg:border-black/[0.06] lg:bg-white lg:p-5 lg:shadow-[0_1px_2px_rgb(0_0_0/0.04)]">
              <div className="flex flex-wrap gap-2">
                {editable && (
                  <Link href={appPath(`/peminjam/pinjam/${documentId}/proposal`)} className="flex-1">
                    <Button size="sm" className="w-full">Lengkapi proposal</Button>
                  </Link>
                )}
                {canCancel && (
                  <Button size="sm" variant="outline" className="flex-1 border-destructive/30 text-destructive hover:bg-destructive/5 hover:text-destructive" onClick={() => setCancelOpen(true)}>
                    Batalkan pengajuan
                  </Button>
                )}
                {!editable && !canCancel && (
                  <Link href={appPath('/peminjam/pinjam/baru')} className="flex-1"><Button size="sm" variant="outline" className="w-full">Buat pengajuan baru</Button></Link>
                )}
              </div>
              {terminalReason && (
                <p className="mt-3 rounded-xl bg-muted/70 p-2.5 text-[0.8125rem]"><span className="font-semibold">Alasan: </span>{terminalReason}</p>
              )}
            </section>
          )}

          {approvedBookings.length > 0 && (
            <section className={detailPanel}>
              <h2 className="mb-1 font-semibold tracking-tight text-[0.9375rem]">Bukti peminjaman</h2>
              <p className="mb-3 text-xs text-muted-foreground">Tunjukkan QR ke petugas saat memakai ruang.</p>
              <div className="grid grid-cols-2 gap-3">
                {approvedBookings.map((booking) => (
                  <div key={booking.id} className="flex flex-col items-center rounded-xl bg-muted/50 p-2 text-center">
                    <BookingQr bookingId={booking.id} label={slotLabel(booking)} />
                    <p className="mt-1 text-[0.6875rem] font-medium leading-tight">{slotLabel(booking)}</p>
                  </div>
                ))}
              </div>
            </section>
          )}

          <section className={`${detailPanel} hidden lg:block`}>
            <h2 className="mb-3 font-semibold tracking-tight text-[0.9375rem]">Riwayat & alur</h2>
            <DocumentTimeline document={document} />
          </section>
        </div>

        <section className={`${detailPanel} order-3 lg:hidden`}>
          <h2 className="mb-3 text-[0.875rem] font-semibold tracking-tight">Riwayat & alur</h2>
          <DocumentTimeline document={document} />
        </section>
      </div>

      <Dialog open={cancelOpen} onOpenChange={setCancelOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Batalkan reservasi?</DialogTitle>
            <DialogDescription>Semua slot yang masih PENDING akan dibatalkan.</DialogDescription>
          </DialogHeader>
          <Input aria-label="Alasan (opsional)" placeholder="Alasan (opsional)" value={reason} onChange={(event) => setReason(event.target.value)} />
          <DialogFooter>
            <Button variant="outline" onClick={() => setCancelOpen(false)}>Tidak</Button>
            <Button variant="destructive" onClick={cancel} disabled={cancelling}>Ya, batalkan</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
    </RoleLayout>
  );
}

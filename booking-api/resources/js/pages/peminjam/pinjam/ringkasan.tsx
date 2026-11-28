import { useState } from 'react';
import { router } from '@inertiajs/react';
import RoleLayout from '@/layouts/RoleLayout';
import { appPath, fetchJson } from '@/lib/http';
import { documentKey, type Document } from '@/types/document';
import { Button } from '@/components/ui/button/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { missingLabels } from '@/lib/completeness';
import { ReservationSummaryCard } from '@/features/bookings/ReservationSummaryCard';
import type { AvailabilityBatch, AvailabilityBatchSlot, ReservationContent, ReservationSummary } from '@/types/reservation';

interface Props {
  document: Document<ReservationContent>;
  summary: ReservationSummary;
}

export default function SummaryPage({ document, summary }: Props) {
  const documentId = documentKey(document);
  const [open, setOpen] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [slotConflicts, setSlotConflicts] = useState<AvailabilityBatchSlot[]>([]);
  const [processing, setProcessing] = useState(false);

  const submit = () =>
    router.post(appPath(`/peminjam/pinjam/${documentId}/submit`), {}, {
      onStart: () => setProcessing(true),
      onFinish: () => setProcessing(false),
      onError: async (errors) => {
        setOpen(false);
        if ('missing' in errors) {
          setSubmitError('Masih ada field proposal yang kurang. Perbaiki di step proposal.');
          return;
        }
        if ('proposal' in errors) {
          setSubmitError('Proposal belum lengkap.');
          return;
        }
        if ('reservation_deadline' in errors) {
          setSubmitError('Reservasi sudah kedaluwarsa. Buat reservasi baru.');
          return;
        }
        if ('slots' in errors) {
          const batch = await fetchJson<{ data: AvailabilityBatch }>('/rooms/check-availability-batch', {
            method: 'POST',
            body: { slots: document.content?.slots ?? [], exclude_document_id: document.id },
          }).catch(() => null);
          setSlotConflicts(batch?.data.slots.filter((slot) => !slot.available) ?? []);
          setSubmitError('Slot bentrok. Batalkan reservasi lalu buat baru.');
          return;
        }
        if ('status' in errors) {
          setSubmitError('Dokumen tidak dapat diproses. Muat ulang halaman.');
          return;
        }
        setSubmitError(Object.values(errors)[0] ?? 'Gagal mengajukan peminjaman.');
      },
    });

  return (
    <RoleLayout>
    <div className="mx-auto max-w-4xl space-y-6">
      <h1 className="text-xl font-semibold tracking-tight text-foreground sm:text-[28px]">Ringkasan dan Pengajuan</h1>
      <ReservationSummaryCard document={document} summary={summary} />
      <Card>
        <CardHeader><CardTitle className="text-base">Kelengkapan proposal</CardTitle></CardHeader>
        <CardContent>
          {summary.completeness.is_complete ? (
            <p className="text-sm text-green-700">Proposal lengkap.</p>
          ) : (
            <ul className="list-disc pl-5 text-sm text-destructive">
              {missingLabels(summary.completeness.missing_fields).map((label) => <li key={label}>{label}</li>)}
            </ul>
          )}
        </CardContent>
      </Card>
      {submitError && <p className="text-sm text-destructive">{submitError}</p>}
      {slotConflicts.length > 0 && (
        <ul className="list-disc pl-5 text-sm text-destructive">
          {slotConflicts.map((slot) => <li key={slot.slot_index}>Slot #{slot.slot_index + 1} bentrok.</li>)}
        </ul>
      )}
      <Button disabled={!summary.completeness.is_complete || processing} onClick={() => setOpen(true)}>
        Ajukan Peminjaman
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Ajukan peminjaman?</DialogTitle>
            <DialogDescription>
              Slot akan dicek ulang terhadap bentrok. Setelah diajukan, jadwal tidak dapat diubah; pembatalan tersedia di halaman detail.
            </DialogDescription>
          </DialogHeader>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setOpen(false)}>Batal</Button>
            <Button onClick={submit} disabled={processing}>Ya, ajukan</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
    </RoleLayout>
  );
}

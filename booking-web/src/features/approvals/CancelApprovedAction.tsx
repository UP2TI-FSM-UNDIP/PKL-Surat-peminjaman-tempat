import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { X } from 'lucide-react';
import { Button } from '@/components/ui/button/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { reservationService } from '@/services/reservation.service';
import { getErrorMessage } from '@/lib/errors';

/** Satu-satunya aksi SPV Sumber Daya pada peminjaman disetujui: batalkan dengan alasan. */
export function CancelApprovedAction({ documentId, onDone }: { documentId: string; onDone: () => void }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  const queryClient = useQueryClient();

  const cancel = useMutation({
    mutationFn: () => reservationService.cancelApproved(documentId, reason.trim()),
    onSuccess: async () => {
      for (const key of ['reservations', 'documents', 'document', 'reservation-summary', 'room-bookings', 'calendar']) {
        await queryClient.invalidateQueries({ queryKey: [key] });
      }
      setOpen(false);
      setReason('');
      toast.success('Peminjaman dibatalkan.');
      onDone();
    },
    onError: (error) => toast.error(getErrorMessage(error, 'Gagal membatalkan peminjaman.')),
  });

  return (
    <>
      <Button size="lg" variant="destructive" className="w-full" onClick={() => setOpen(true)}>
        <X className="size-4" /> Batalkan
      </Button>
      <Dialog open={open} onOpenChange={(next) => { setOpen(next); if (!next) setReason(''); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Batalkan peminjaman?</DialogTitle>
            <DialogDescription>
              Seluruh jadwal pada pengajuan ini akan dibatalkan dan alasan ditampilkan kepada peminjam.
            </DialogDescription>
          </DialogHeader>
          <Textarea
            aria-label="Alasan pembatalan"
            placeholder="Tulis alasan pembatalan…"
            className="rounded-xl"
            rows={4}
            value={reason}
            onChange={(event) => setReason(event.target.value)}
          />
          <DialogFooter>
            <Button variant="secondary" onClick={() => { setOpen(false); setReason(''); }}>Batal</Button>
            <Button variant="destructive" disabled={!reason.trim() || cancel.isPending} onClick={() => cancel.mutate()}>
              Ya, batalkan
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

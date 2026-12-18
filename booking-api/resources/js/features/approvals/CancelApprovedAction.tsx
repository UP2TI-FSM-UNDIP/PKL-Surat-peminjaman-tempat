import { useState } from 'react';
import { router } from '@inertiajs/react';
import { X } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { appPath } from '@/lib/http';

/** Satu-satunya aksi SPV Sumber Daya pada peminjaman disetujui: batalkan dengan alasan. */
export function CancelApprovedAction({ documentId }: { documentId: string }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [pending, setPending] = useState(false);

  const close = () => {
    setOpen(false);
    setReason('');
  };

  // Server mengarahkan ke daftar dengan flash sukses; aturan "belum dimulai" dicek ulang di backend.
  const submit = () =>
    router.post(
      appPath(`/spv-sumberdaya/${documentId}/cancel-approved`),
      { reason: reason.trim() },
      {
        preserveScroll: true,
        onStart: () => setPending(true),
        onFinish: () => setPending(false),
        onSuccess: close,
        onError: (errors) => toast.error(Object.values(errors)[0] || 'Gagal membatalkan peminjaman.'),
      },
    );

  return (
    <>
      <Button size="lg" variant="destructive" className="w-full" onClick={() => setOpen(true)}>
        <X className="size-4" /> Batalkan
      </Button>
      <Dialog open={open} onOpenChange={(next) => { if (!next) close(); }}>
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
            <Button variant="secondary" onClick={close}>Batal</Button>
            <Button variant="destructive" disabled={!reason.trim() || pending} onClick={submit}>
              Ya, batalkan
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

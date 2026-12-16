import { useState } from 'react';
import { createFileRoute } from '@tanstack/react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { DocumentStatusBadge } from '@/components/DocumentStatusBadge';
import { PageHeader } from '@/components/common/PageHeader';
import { TableCard } from '@/components/common/TableCard';
import { SlotList } from '@/components/common/SlotList';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { reservationService } from '@/services/reservation.service';
import { documentKey, type Document } from '@/types/document';
import type { ReservationContent } from '@/types/reservation';
import { getErrorMessage } from '@/lib/errors';

export const Route = createFileRoute('/spv-sumberdaya/')({
  component: SpvCancellationPage,
});

function SpvCancellationPage() {
  const queryClient = useQueryClient();
  const [selected, setSelected] = useState<Document<ReservationContent> | null>(null);
  const [reason, setReason] = useState('');

  const query = useQuery({
    queryKey: ['reservations', 'cancellable-approved'],
    queryFn: () => reservationService.cancellableApproved(),
  });
  const documents = query.data ?? [];

  const cancel = useMutation({
    mutationFn: (input: { documentId: string; reason: string }) =>
      reservationService.cancelApproved(input.documentId, input.reason.trim()),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['reservations', 'cancellable-approved'] });
      await queryClient.invalidateQueries({ queryKey: ['documents'] });
      await queryClient.invalidateQueries({ queryKey: ['document'] });
      await queryClient.invalidateQueries({ queryKey: ['reservation-summary'] });
      await queryClient.invalidateQueries({ queryKey: ['room-bookings'] });
      await queryClient.invalidateQueries({ queryKey: ['calendar'] });
      setSelected(null);
      setReason('');
      toast.success('Peminjaman dibatalkan.');
    },
    onError: (error) => toast.error(getErrorMessage(error, 'Gagal membatalkan peminjaman.')),
  });

  const submit = () => {
    if (!selected || !reason.trim()) return;
    cancel.mutate({ documentId: documentKey(selected), reason });
  };

  return (
    <div className="space-y-4">
      <PageHeader
        title="Batalkan Peminjaman"
        count={documents.length}
        description="Peminjaman yang sudah disetujui dan belum dimulai."
      />

      <div className="space-y-2 md:hidden">
        {documents.map((document) => (
          <div
            key={document.id}
            className="rounded-2xl border border-black/[0.06] bg-white p-3.5 shadow-[0_1px_2px_rgb(0_0_0/0.04)]"
          >
            <div className="mb-2 flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[0.875rem] font-semibold leading-snug">
                  {document.content?.event_name || document.content?.purpose || document.title}
                </p>
                <p className="text-xs text-muted-foreground">{document.creator?.name ?? '—'}</p>
              </div>
              <DocumentStatusBadge doc={document} />
            </div>
            <SlotList slots={document.content?.slots} />
            <Button
              size="sm"
              variant="outline"
              className="mt-3 w-full border-destructive/30 text-destructive hover:bg-destructive/5 hover:text-destructive"
              onClick={() => { setSelected(document); setReason(''); }}
            >
              Batalkan
            </Button>
          </div>
        ))}
      </div>

      <TableCard className="hidden md:block">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Pengajuan</TableHead>
              <TableHead>Jadwal (tanggal · jam · ruang)</TableHead>
              <TableHead>Status</TableHead>
              <TableHead />
            </TableRow>
          </TableHeader>
          <TableBody>
            {documents.map((document) => (
              <TableRow key={document.id}>
                <TableCell className="align-top whitespace-normal">
                  <p className="font-medium">
                    {document.content?.event_name || document.content?.purpose || document.title}
                  </p>
                  <p className="text-xs text-muted-foreground">{document.creator?.name ?? '—'}</p>
                </TableCell>
                <TableCell className="align-top"><SlotList slots={document.content?.slots} /></TableCell>
                <TableCell className="align-top"><DocumentStatusBadge doc={document} /></TableCell>
                <TableCell className="align-top text-right">
                  <Button
                    size="sm"
                    variant="outline"
                    className="border-destructive/30 text-destructive hover:bg-destructive/5 hover:text-destructive"
                    onClick={() => { setSelected(document); setReason(''); }}
                  >
                    Batalkan
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableCard>

      {!query.isLoading && documents.length === 0 && (
        <p className="text-sm text-muted-foreground">Tidak ada peminjaman yang dapat dibatalkan.</p>
      )}

      <Dialog open={selected !== null} onOpenChange={(open) => {
        if (!open) { setSelected(null); setReason(''); }
      }}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Batalkan peminjaman?</DialogTitle>
            <DialogDescription>
              Seluruh jadwal pada pengajuan ini akan dibatalkan dan alasan ditampilkan kepada peminjam.
            </DialogDescription>
          </DialogHeader>
          {selected && (
            <div className="space-y-3 rounded-xl bg-muted/50 p-3 text-[0.8125rem]">
              <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1">
                {([
                  ['Kegiatan', selected.content?.event_name || selected.content?.purpose || selected.title],
                  ['Organisasi', selected.content?.nama_organisasi],
                  ['Pemohon', [selected.creator?.name, selected.unit?.name].filter(Boolean).join(' · ')],
                  ['Ketua pelaksana', selected.content?.ketua_pelaksana_nama],
                  ['Peserta', selected.content?.expected_participants ? `${selected.content.expected_participants} orang` : null],
                ] as const).map(([label, value]) => (
                  <div key={label} className="contents">
                    <dt className="text-muted-foreground">{label}</dt>
                    <dd className="font-medium">{value || '—'}</dd>
                  </div>
                ))}
              </dl>
              <SlotList slots={selected.content?.slots} />
            </div>
          )}
          <Textarea
            aria-label="Alasan pembatalan"
            placeholder="Tulis alasan pembatalan…"
            className="rounded-xl"
            rows={4}
            value={reason}
            onChange={(event) => setReason(event.target.value)}
          />
          <DialogFooter>
            <Button variant="secondary" onClick={() => setSelected(null)}>Batal</Button>
            <Button
              variant="destructive"
              disabled={!reason.trim() || cancel.isPending}
              onClick={submit}
            >
              Ya, batalkan
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

import { createFileRoute, Link } from '@tanstack/react-router';
import { useQuery } from '@tanstack/react-query';
import { Button } from '@/components/ui/button/button';
import { DocumentStatusBadge } from '@/components/DocumentStatusBadge';
import { PageHeader } from '@/components/common/PageHeader';
import { TableCard } from '@/components/common/TableCard';
import { SlotList } from '@/components/common/SlotList';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { reservationService } from '@/services/reservation.service';
import { documentKey } from '@/types/document';

export const Route = createFileRoute('/spv-sumberdaya/')({
  component: SpvCancellationPage,
});

function SpvCancellationPage() {
  const query = useQuery({
    queryKey: ['reservations', 'cancellable-approved'],
    queryFn: () => reservationService.cancellableApproved(),
  });
  const documents = query.data ?? [];

  return (
    <div className="space-y-4">
      <PageHeader
        title="Batalkan Peminjaman"
        count={documents.length}
        description="Peminjaman yang sudah disetujui dan belum dimulai."
      />

      <div className="space-y-2 md:hidden">
        {documents.map((document) => (
          <Link
            key={document.id}
            to="/spv-sumberdaya/$documentId"
            params={{ documentId: documentKey(document) }}
            className="block rounded-2xl border border-black/[0.06] bg-white p-3.5 shadow-[0_1px_2px_rgb(0_0_0/0.04)] active:bg-muted/50"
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
          </Link>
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
                  <Link to="/spv-sumberdaya/$documentId" params={{ documentId: documentKey(document) }}>
                    <Button size="sm" variant="outline">Tinjau</Button>
                  </Link>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableCard>

      {!query.isLoading && documents.length === 0 && (
        <p className="text-sm text-muted-foreground">Tidak ada peminjaman yang dapat dibatalkan.</p>
      )}
    </div>
  );
}

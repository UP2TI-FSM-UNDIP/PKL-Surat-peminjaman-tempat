import { Link } from '@inertiajs/react';
import RoleLayout from '@/layouts/RoleLayout';
import { appPath } from '@/lib/http';
import { documentKey, type Document } from '@/types/document';
import type { ReservationContent } from '@/types/reservation';
import { Button } from '@/components/ui/button/button';
import { PageHeader } from '@/components/common/PageHeader';
import { TableCard } from '@/components/common/TableCard';
import { SlotList } from '@/components/common/SlotList';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { DocumentStatusBadge } from '@/components/DocumentStatusBadge';

/** Peminjaman disetujui yang masih bisa dibatalkan SPV Sumber Daya; aksi batal ada di detail. */
export default function SpvCancellationPage({ documents }: { documents: Document<ReservationContent>[] }) {
  const detailPath = (document: Document<ReservationContent>) => appPath(`/spv-sumberdaya/${documentKey(document)}`);

  return (
    <RoleLayout>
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
            href={detailPath(document)}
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
                  <Link href={detailPath(document)}>
                    <Button size="sm" variant="outline">Tinjau</Button>
                  </Link>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableCard>

      {documents.length === 0 && (
        <p className="text-sm text-muted-foreground">Tidak ada peminjaman yang dapat dibatalkan.</p>
      )}
    </div>
    </RoleLayout>
  );
}

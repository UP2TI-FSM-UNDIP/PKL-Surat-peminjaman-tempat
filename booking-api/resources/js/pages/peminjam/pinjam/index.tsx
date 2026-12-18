import { documentKey } from '@/types/document';
import { formatDateShort } from '@/lib/date';
import { SlotList } from '@/components/common/SlotList';
import { Link, router } from '@inertiajs/react';
import RoleLayout from '@/layouts/RoleLayout';
import { appPath } from '@/lib/http';
import type { Document } from '@/types/document';
import type { ReservationContent } from '@/types/reservation';
import { Button } from '@/components/ui/button/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { DocumentStatusBadge } from '@/components/DocumentStatusBadge';
import { PageHeader } from '@/components/common/PageHeader';
import { EmptyRow, TableCard } from '@/components/common/TableCard';

/** Filter status disederhanakan: beberapa status digabung dalam satu kelompok. */
const filters = [
  { value: 'ALL', label: 'Semua' },
  { value: 'DRAFT,REVISION', label: 'Perlu dilengkapi' },
  { value: 'IN_PROGRESS', label: 'Diproses' },
  { value: 'APPROVED', label: 'Disetujui' },
  { value: 'REJECTED,EXPIRED,CANCELLED', label: 'Tidak aktif' },
] as const;

interface Props {
  status: string;
  documents: Document<ReservationContent>[];
  pagination: { current_page: number; last_page: number; per_page: number; total: number };
}

export default function SubmissionListPage({ status, documents, pagination }: Props) {
  const page = pagination.current_page;
  const visit = (nextStatus: string, nextPage: number) =>
    router.get(
      appPath('/peminjam/pinjam'),
      { ...(nextStatus ? { status: nextStatus } : {}), ...(nextPage > 1 ? { page_my: nextPage } : {}) },
      { preserveScroll: true, preserveState: true },
    );
  const detailPath = (document: Document<ReservationContent>) => appPath(`/peminjam/pinjam/${documentKey(document)}`);

  return (
    <RoleLayout>
    <div className="space-y-4">
      <PageHeader
        title="Daftar pengajuan"
        count={pagination.total}
        actions={<Link href={appPath('/peminjam/pinjam/baru')} data={{ jenis: 'reservasi' }}><Button>Buat reservasi</Button></Link>}
      />
      <SegmentedControl
        ariaLabel='Filter status pengajuan'
        value={status || 'ALL'}
        onChange={(value) => visit(value === 'ALL' ? '' : value, 1)}
        options={filters}
      />
      <div className="space-y-2 md:hidden">
        {documents.map((document) => (
          <Link
            key={document.id}
            href={detailPath(document)}
            className="block rounded-2xl border border-black/[0.06] bg-white p-3.5 shadow-[0_1px_2px_rgb(0_0_0/0.04)] active:bg-muted/50"
          >
            <div className="mb-2 flex items-start justify-between gap-2">
              <p className="min-w-0 text-[0.875rem] font-semibold leading-snug">{document.content?.event_name || document.content?.purpose || document.title}</p>
              <DocumentStatusBadge doc={document} />
            </div>
            <SlotList slots={document.content?.slots} />
            {['DRAFT', 'REVISION'].includes(document.status) && (
              <p className="mt-2 text-xs text-destructive">Lengkapi proposal sebelum {formatDateShort(document.reservation_deadline)}</p>
            )}
          </Link>
        ))}
        {documents.length === 0 && (
          <p className="rounded-2xl bg-white p-6 text-center text-[0.8125rem] text-muted-foreground">Belum ada pengajuan.</p>
        )}
      </div>
      <TableCard className="hidden md:block">
      <Table>
        <TableHeader><TableRow><TableHead>Kegiatan</TableHead><TableHead>Jadwal (tanggal · jam · ruang)</TableHead><TableHead>Batas proposal</TableHead><TableHead>Status</TableHead><TableHead /></TableRow></TableHeader>
        <TableBody>
          {documents.map((document) => (
            <TableRow key={document.id}>
              <TableCell className="align-top font-medium whitespace-normal">{document.content?.event_name || document.content?.purpose || document.title}</TableCell>
              <TableCell className="align-top"><SlotList slots={document.content?.slots} /></TableCell>
              <TableCell className="align-top">{['DRAFT', 'REVISION'].includes(document.status) ? formatDateShort(document.reservation_deadline) : <span className="text-muted-foreground">—</span>}</TableCell>
              <TableCell className="align-top"><DocumentStatusBadge doc={document} /></TableCell>
              <TableCell className="align-top">
                {/* -my-1.5: tengah tombol (h-8) sejajar badge status (~20px) di sel align-top */}
                <div className="-my-1.5 flex justify-end">
                  <Link href={detailPath(document)}>
                    <Button size="sm" variant="outline">{['DRAFT', 'REVISION'].includes(document.status) ? 'Lengkapi' : 'Lihat'}</Button>
                  </Link>
                </div>
              </TableCell>
            </TableRow>
          ))}
          {documents.length === 0 && <EmptyRow colSpan={5}>Belum ada pengajuan.</EmptyRow>}
        </TableBody>
      </Table>
      </TableCard>
      {pagination.last_page > 1 && (
        <div className="flex justify-end gap-2">
          <Button variant="outline" disabled={page <= 1} onClick={() => visit(status, page - 1)}>Sebelumnya</Button>
          <Button variant="outline" disabled={page >= pagination.last_page} onClick={() => visit(status, page + 1)}>Berikutnya</Button>
        </div>
      )}
    </div>
    </RoleLayout>
  );
}

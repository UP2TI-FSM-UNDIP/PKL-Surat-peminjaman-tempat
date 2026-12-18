import { Fragment, useSyncExternalStore, type MouseEvent, type ReactNode } from 'react';
import { ChevronDown, Pencil, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import type { User } from '@/types/admin';

type Breakpoint = 'sm' | 'md' | 'lg' | 'xl' | '2xl';

/**
 * Kelas statis per breakpoint (Tailwind hanya mengenali nama kelas utuh):
 * `column` menampilkan kolom mulai breakpoint itu, `detail` menyembunyikan
 * salinannya di panel detail begitu kolomnya sudah tampil.
 */
const SHOW_FROM: Record<Breakpoint, { column: string; detail: string }> = {
  sm: { column: 'hidden sm:table-cell', detail: 'sm:hidden' },
  md: { column: 'hidden md:table-cell', detail: 'md:hidden' },
  lg: { column: 'hidden lg:table-cell', detail: 'lg:hidden' },
  xl: { column: 'hidden xl:table-cell', detail: 'xl:hidden' },
  '2xl': { column: 'hidden 2xl:table-cell', detail: '2xl:hidden' },
};

/**
 * Lebar layar minimum tempat tiap kolom opsional mulai tampil.
 * Nama dan Aksi selalu tampil; kolom yang belum tampil pindah ke detail baris.
 */
const COLUMN_BREAKPOINT: Record<'no' | 'email' | 'role' | 'unit' | 'status', Breakpoint> = {
  role: 'sm',
  email: 'md',
  no: 'lg',
  unit: 'xl',
  status: '2xl',
};

/** Media query breakpoint Tailwind v4 (rem, mengikuti ukuran font browser). */
const BREAKPOINT_QUERY: Record<Breakpoint, string> = {
  sm: '(min-width: 40rem)',
  md: '(min-width: 48rem)',
  lg: '(min-width: 64rem)',
  xl: '(min-width: 80rem)',
  '2xl': '(min-width: 96rem)',
};

const hasMatchMedia = () => typeof window !== 'undefined' && typeof window.matchMedia === 'function';

const subscribeBreakpointChange = (onChange: () => void) => {
  if (!hasMatchMedia()) return () => {};
  const mediaQueries = Object.values(BREAKPOINT_QUERY).map((query) => window.matchMedia(query));
  mediaQueries.forEach((mediaQuery) => mediaQuery.addEventListener('change', onChange));
  return () => mediaQueries.forEach((mediaQuery) => mediaQuery.removeEventListener('change', onChange));
};

/**
 * Jumlah kolom yang sedang terlihat (Nama + Aksi + kolom opsional yang sudah tampil).
 * Dipakai sebagai colSpan baris kosong/detail: dengan `table-fixed`, colSpan yang melebihi
 * kolom terlihat membuat kolom grid kosong yang ikut membagi lebar tabel.
 */
const useVisibleColumnCount = () =>
  useSyncExternalStore(subscribeBreakpointChange, () =>
    hasMatchMedia()
      ? 2 + Object.values(COLUMN_BREAKPOINT).filter((bp) => window.matchMedia(BREAKPOINT_QUERY[bp]).matches).length
      : 2,
  );

const formatTanggal = (value: string) => new Date(value).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });

interface Props {
  users: User[];
  offset: number;
  filtered: boolean;
  expandedUserId: number | null;
  onToggle: (id: number) => void;
  onEdit: (user: User) => void;
  onDelete: (user: User) => void;
}

export function UserTable({ users, offset, filtered, expandedUserId, onToggle, onEdit, onDelete }: Props) {
  const visibleColumnCount = useVisibleColumnCount();
  return (
    <Table className="table-fixed">
      <TableHeader>
        <TableRow>
          <TableHead className={`${SHOW_FROM[COLUMN_BREAKPOINT.no].column} w-12 px-2 text-center`}>No</TableHead>
          <TableHead>Nama</TableHead>
          <TableHead className={SHOW_FROM[COLUMN_BREAKPOINT.email].column}>Email</TableHead>
          <TableHead className={SHOW_FROM[COLUMN_BREAKPOINT.role].column}>Role</TableHead>
          <TableHead className={SHOW_FROM[COLUMN_BREAKPOINT.unit].column}>Unit</TableHead>
          <TableHead className={`${SHOW_FROM[COLUMN_BREAKPOINT.status].column} w-24 px-2`}>Status</TableHead>
          <TableHead className="w-32 text-center">Aksi</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {users.length === 0 ? (
          <TableRow>
            <TableCell colSpan={visibleColumnCount} className="h-32 text-center text-gray-500">
              {filtered ? 'Tidak ada user yang sesuai dengan filter' : 'Belum ada user'}
            </TableCell>
          </TableRow>
        ) : (
          users.map((user, index) => {
            const isExpanded = expandedUserId === user.id;
            const unitLabel = user.unit ? `${user.unit.name} (${user.unit.code})` : null;
            const roleBadge = (
              <span className="inline-flex items-center rounded-full bg-blue-100 px-2.5 py-0.5 text-xs font-medium text-blue-700">
                {user.role?.name || '-'}
              </span>
            );
            const statusBadge = (
              <span className="inline-flex rounded-full bg-[#e8f8ee] px-2 py-0.5 text-xs font-medium text-[#1f8a4c]">
                {user.status || 'Aktif'}
              </span>
            );
            // Isi detail: kolom yang sedang tersembunyi + data yang memang hanya ada di detail.
            const detailItems: Array<[string, ReactNode, string]> = [
              ['Role', roleBadge, SHOW_FROM[COLUMN_BREAKPOINT.role].detail],
              ['Unit', unitLabel, SHOW_FROM[COLUMN_BREAKPOINT.unit].detail],
              ['Status', statusBadge, SHOW_FROM[COLUMN_BREAKPOINT.status].detail],
              ['Terdaftar', formatTanggal(user.created_at), ''],
              ['Diperbarui', formatTanggal(user.updated_at), ''],
            ];
            // Hentikan klik tombol aksi agar tidak ikut men-toggle baris.
            const stop = (action: () => void) => (event: MouseEvent<HTMLButtonElement>) => {
              event.stopPropagation();
              action();
            };
            return (
              <Fragment key={user.id}>
                <TableRow
                  onClick={() => {
                    if (!window.getSelection()?.toString()) onToggle(user.id);
                  }}
                  className={`cursor-pointer ${isExpanded ? 'border-b-0 bg-muted/40 hover:bg-muted/40' : ''}`}
                >
                  <TableCell className={`${SHOW_FROM[COLUMN_BREAKPOINT.no].column} px-2 text-center text-sm font-medium`}>
                    {offset + index + 1}
                  </TableCell>
                  <TableCell className="whitespace-normal text-sm font-medium text-gray-900">
                    <div className="break-words">{user.name}</div>
                    <div className={`${SHOW_FROM[COLUMN_BREAKPOINT.email].detail} mt-0.5 break-all text-xs font-normal text-gray-500`}>
                      {user.email}
                    </div>
                  </TableCell>
                  <TableCell className={`${SHOW_FROM[COLUMN_BREAKPOINT.email].column} whitespace-normal break-all text-sm text-gray-500`}>
                    {user.email}
                  </TableCell>
                  <TableCell className={`${SHOW_FROM[COLUMN_BREAKPOINT.role].column} whitespace-normal`}>
                    {roleBadge}
                  </TableCell>
                  <TableCell className={`${SHOW_FROM[COLUMN_BREAKPOINT.unit].column} whitespace-normal break-words text-sm text-gray-500`}>
                    {unitLabel || '—'}
                  </TableCell>
                  <TableCell className={`${SHOW_FROM[COLUMN_BREAKPOINT.status].column} px-2`}>{statusBadge}</TableCell>
                  <TableCell className="px-2">
                    <div className="flex items-center justify-center gap-1">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={stop(() => onToggle(user.id))}
                        aria-expanded={isExpanded}
                        aria-label={isExpanded ? 'Sembunyikan detail' : 'Lihat detail'}
                        className="h-8 w-8 p-0"
                      >
                        <ChevronDown className={`h-4 w-4 transition-transform ${isExpanded ? 'rotate-180' : ''}`} />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={stop(() => onEdit(user))}
                        aria-label="Edit pengguna"
                        className="h-8 w-8 p-0"
                      >
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={stop(() => onDelete(user))}
                        aria-label="Hapus pengguna"
                        className="h-8 w-8 p-0 text-red-600 hover:bg-red-50 hover:text-red-700"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
                <TableRow className={`bg-muted/40 hover:bg-muted/40 ${isExpanded ? '' : 'border-b-0'}`} inert={!isExpanded}>
                  <TableCell colSpan={visibleColumnCount} className="whitespace-normal p-0">
                    <div
                      className={`grid transition-[grid-template-rows,opacity] duration-200 ease-out ${
                        isExpanded ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'
                      }`}
                    >
                      <div className="overflow-hidden">
                        <dl className="grid grid-cols-2 gap-x-4 gap-y-3 px-4 py-3 sm:px-6 md:grid-cols-4">
                          {detailItems.map(([label, value, hideClass]) => (
                            <div key={label} className={`min-w-0 ${hideClass}`}>
                              <dt className="text-[0.6875rem] font-medium uppercase tracking-wide text-muted-foreground">{label}</dt>
                              <dd className="mt-0.5 break-words text-sm font-medium text-foreground">{value || '—'}</dd>
                            </div>
                          ))}
                        </dl>
                      </div>
                    </div>
                  </TableCell>
                </TableRow>
              </Fragment>
            );
          })
        )}
      </TableBody>
    </Table>
  );
}

import { Fragment } from 'react';
import { ChevronDown, Pencil, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { DetailGrid } from '@/components/common/FormDialog';
import type { User } from '@/types/admin';

/** Jumlah kolom tabel pengguna; dipakai juga untuk baris kosong dan baris detail yang melebar. */
const TABLE_COLUMN_COUNT = 5;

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

const cell = 'py-2 text-xs sm:py-3 sm:text-sm';

export function UserTable({ users, offset, filtered, expandedUserId, onToggle, onEdit, onDelete }: Props) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead className="w-8 text-center text-xs sm:w-12.5 sm:text-sm">No</TableHead>
          <TableHead className="text-xs sm:text-sm">Nama</TableHead>
          <TableHead className="hidden text-xs sm:table-cell sm:text-sm">Email</TableHead>
          <TableHead className="text-xs sm:text-sm">Role</TableHead>
          <TableHead className="w-20 text-center text-xs sm:w-auto sm:text-sm">Aksi</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {users.length === 0 ? (
          <TableRow>
            <TableCell colSpan={TABLE_COLUMN_COUNT} className="h-32 text-center text-gray-500">
              {filtered ? 'Tidak ada user yang sesuai dengan filter' : 'Belum ada user'}
            </TableCell>
          </TableRow>
        ) : (
          users.map((user, index) => {
            const isExpanded = expandedUserId === user.id;
            return (
              <Fragment key={user.id}>
                <TableRow className={isExpanded ? 'border-b-0 bg-muted/40 hover:bg-muted/40' : undefined}>
                  <TableCell className={`text-center font-medium ${cell}`}>{offset + index + 1}</TableCell>
                  <TableCell className={`font-medium text-gray-900 ${cell}`}>
                    <div>{user.name}</div>
                    <div className="mt-0.5 text-[10px] text-gray-500 sm:hidden">{user.email}</div>
                  </TableCell>
                  <TableCell className={`hidden text-gray-500 sm:table-cell ${cell}`}>{user.email}</TableCell>
                  <TableCell className={`text-gray-500 ${cell}`}>
                    <span className="inline-flex items-center rounded-full bg-blue-100 px-1.5 py-0.5 text-[10px] font-medium text-blue-700 sm:px-2.5 sm:text-xs">
                      {user.role?.name || '-'}
                    </span>
                  </TableCell>
                  <TableCell className="py-2 sm:py-3">
                    <div className="flex items-center justify-center gap-1 sm:gap-2">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => onToggle(user.id)}
                        aria-expanded={isExpanded}
                        aria-label={isExpanded ? 'Sembunyikan detail' : 'Lihat detail'}
                        className="h-6 w-6 p-0 sm:h-8 sm:w-8"
                      >
                        <ChevronDown className={`h-3 w-3 transition-transform sm:h-4 sm:w-4 ${isExpanded ? 'rotate-180' : ''}`} />
                      </Button>
                      <Button variant="ghost" size="sm" onClick={() => onEdit(user)} className="h-6 w-6 p-0 sm:h-8 sm:w-8">
                        <Pencil className="h-3 w-3 sm:h-4 sm:w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => onDelete(user)}
                        className="h-6 w-6 p-0 text-red-600 hover:bg-red-50 hover:text-red-700 sm:h-8 sm:w-8"
                      >
                        <Trash2 className="h-3 w-3 sm:h-4 sm:w-4" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
                <TableRow className={`bg-muted/40 hover:bg-muted/40 ${isExpanded ? '' : 'border-b-0'}`} inert={!isExpanded}>
                  <TableCell colSpan={TABLE_COLUMN_COUNT} className="whitespace-normal p-0">
                    <div
                      className={`grid transition-[grid-template-rows,opacity] duration-200 ease-out ${
                        isExpanded ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'
                      }`}
                    >
                      <div className="overflow-hidden">
                        <div className="px-4 py-3 sm:px-6">
                          <DetailGrid
                            className="grid-cols-1 md:grid-cols-4"
                            items={[
                              ['Unit', user.unit ? `${user.unit.name} (${user.unit.code})` : null],
                              [
                                'Status',
                                <span className="inline-flex rounded-full bg-[#e8f8ee] px-2 py-0.5 text-xs font-medium text-[#1f8a4c]">{user.status || 'Aktif'}</span>,
                              ],
                              ['Terdaftar', formatTanggal(user.created_at)],
                              ['Diperbarui', formatTanggal(user.updated_at)],
                            ]}
                          />
                        </div>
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

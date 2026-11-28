import { Eye, Pencil, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import type { Unit } from '@/types/admin';
import { CategoryBadge } from './CategoryBadge';

interface Props {
  units: Unit[];
  searching: boolean;
  onDetail: (unit: Unit) => void;
  onEdit: (unit: Unit) => void;
  onDelete: (unit: Unit) => void;
}

const cell = 'py-2 text-xs sm:py-3 sm:text-sm';

export function UnitTable({ units, searching, onDetail, onEdit, onDelete }: Props) {
  return (
    <Table className="w-full min-w-[640px]">
      <TableHeader>
        <TableRow>
          <TableHead className="hidden w-8 text-center text-xs sm:table-cell sm:w-12 sm:text-sm">ID</TableHead>
          <TableHead className="w-[25%] text-xs sm:text-sm">Nama Unit</TableHead>
          <TableHead className="hidden w-[15%] text-xs sm:text-sm md:table-cell">Kode</TableHead>
          <TableHead className="hidden w-[15%] text-xs sm:text-sm lg:table-cell">Kategori</TableHead>
          <TableHead className="hidden w-[20%] text-xs sm:text-sm xl:table-cell">Parent Unit</TableHead>
          <TableHead className="hidden w-[12%] text-xs sm:text-sm lg:table-cell">Dibuat</TableHead>
          <TableHead className="w-20 text-center text-xs sm:w-auto sm:text-sm">Aksi</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {units.length === 0 ? (
          <TableRow>
            <TableCell colSpan={7} className="h-32 text-center text-gray-500">
              {searching ? 'Tidak ada unit yang sesuai dengan pencarian' : 'Belum ada unit'}
            </TableCell>
          </TableRow>
        ) : (
          units.map((unit) => (
            <TableRow key={unit.id}>
              <TableCell className={`hidden text-center sm:table-cell ${cell}`}>{unit.id}</TableCell>
              <TableCell className={`font-medium text-gray-900 ${cell}`}>
                <div>{unit.name}</div>
                <div className="mt-0.5 text-[10px] text-gray-500 md:hidden">
                  <code className="rounded bg-gray-100 px-1 py-0.5 text-[10px]">{unit.code}</code>
                </div>
                <div className="mt-1 lg:hidden">
                  <CategoryBadge category={unit.category} />
                </div>
              </TableCell>
              <TableCell className={`hidden text-gray-500 md:table-cell ${cell}`}>
                <code className="rounded bg-gray-100 px-2 py-1 text-xs">{unit.code}</code>
              </TableCell>
              <TableCell className={`hidden text-gray-500 lg:table-cell ${cell}`}>
                <CategoryBadge category={unit.category} />
              </TableCell>
              <TableCell className={`hidden text-gray-500 xl:table-cell ${cell}`}>{unit.parent?.name || '-'}</TableCell>
              <TableCell className={`hidden text-gray-500 lg:table-cell ${cell}`}>
                {new Date(unit.created_at).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })}
              </TableCell>
              <TableCell className="py-2 sm:py-3">
                <div className="flex items-center justify-center gap-1 sm:gap-2">
                  <Button variant="ghost" size="sm" onClick={() => onDetail(unit)} className="h-6 w-6 p-0 sm:h-8 sm:w-8">
                    <Eye className="h-3 w-3 sm:h-4 sm:w-4" />
                  </Button>
                  <Button variant="ghost" size="sm" onClick={() => onEdit(unit)} className="h-6 w-6 p-0 sm:h-8 sm:w-8">
                    <Pencil className="h-3 w-3 sm:h-4 sm:w-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => onDelete(unit)}
                    className="h-6 w-6 p-0 text-red-600 hover:bg-red-50 hover:text-red-700 sm:h-8 sm:w-8"
                  >
                    <Trash2 className="h-3 w-3 sm:h-4 sm:w-4" />
                  </Button>
                </div>
              </TableCell>
            </TableRow>
          ))
        )}
      </TableBody>
    </Table>
  );
}

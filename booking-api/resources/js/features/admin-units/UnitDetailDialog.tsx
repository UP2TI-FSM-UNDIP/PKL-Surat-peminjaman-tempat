import { Button } from '@/components/ui/button/button';
import { DetailGrid, FormDialog } from '@/components/common/FormDialog';
import type { Unit, User } from '@/types/admin';
import { CategoryBadge } from './CategoryBadge';

const formatTanggal = (value: string) => new Date(value).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  unit: Unit | null;
  members: User[];
  isLoading: boolean;
}

export function UnitDetailDialog({ open, onOpenChange, unit, members, isLoading }: Props) {
  const heading = 'mb-2 text-[0.6875rem] font-semibold uppercase tracking-wide text-muted-foreground';

  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Detail unit"
      description={unit?.name}
      size="md"
      footer={<Button onClick={() => onOpenChange(false)}>Tutup</Button>}
    >
      {unit && (
        <div className="space-y-4">
          <DetailGrid
            items={[
              ['Kode', <code className="rounded bg-muted px-1.5 py-0.5 text-[0.8125rem]">{unit.code}</code>],
              ['Kategori', <CategoryBadge category={unit.category} />],
              ['Unit induk', unit.parent ? `${unit.parent.name} (${unit.parent.code})` : null, true],
              ['Deskripsi', unit.description, true],
              ['Dibuat', formatTanggal(unit.created_at)],
              ['Diperbarui', formatTanggal(unit.updated_at)],
            ]}
          />
          {unit.children && unit.children.length > 0 && (
            <div className="border-t border-black/[0.06] pt-4">
              <h3 className={heading}>Sub-unit ({unit.children.length})</h3>
              <div className="flex flex-wrap gap-1.5">
                {unit.children.map((child) => (
                  <span key={child.id} className="rounded-full bg-muted px-2.5 py-1 text-xs font-medium">{child.name}</span>
                ))}
              </div>
            </div>
          )}
          <div className="border-t border-black/[0.06] pt-4">
            <h3 className={heading}>Pengguna di unit ini{members.length > 0 ? ` (${members.length})` : ''}</h3>
            {isLoading ? (
              <p className="text-[0.8125rem] text-muted-foreground">Memuat…</p>
            ) : members.length > 0 ? (
              <ul className="divide-y divide-black/[0.05] overflow-hidden rounded-xl bg-muted/60">
                {members.map((user) => (
                  <li key={user.id} className="flex min-w-0 items-center justify-between gap-3 px-3 py-2">
                    <span className="truncate text-[0.8125rem] font-medium">{user.name}</span>
                    <span className="truncate text-xs text-muted-foreground">{user.email}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-[0.8125rem] text-muted-foreground">Belum ada pengguna.</p>
            )}
          </div>
        </div>
      )}
    </FormDialog>
  );
}

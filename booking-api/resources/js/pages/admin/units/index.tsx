import { useState, type FormEvent } from 'react';
import { router } from '@inertiajs/react';
import { Plus, Search } from 'lucide-react';
import RoleLayout from '@/layouts/RoleLayout';
import { Button } from '@/components/ui/button/button';
import { Input } from '@/components/ui/input';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { ConfirmDeleteDialog } from '@/components/common/ConfirmDeleteDialog';
import { useDebounce } from '@/hooks/useDebounce';
import { useFormSubmit } from '@/hooks/useFormSubmit';
import { appPath } from '@/lib/http';
import { UnitFormDialog, type UnitFormData } from '@/features/admin-units/UnitFormDialog';
import { UnitDetailDialog } from '@/features/admin-units/UnitDetailDialog';
import { UnitTable } from '@/features/admin-units/UnitTable';
import { UNIT_CATEGORIES, type Unit, type UnitCategory, type User } from '@/types/admin';

type Dialog = 'create' | 'edit' | 'detail' | 'delete' | null;

const emptyForm: UnitFormData = { name: '', code: '', description: '', category: 'HMD', parent_id: undefined };

export default function UnitsPage({ units }: { units: Unit[] }) {
  const [searchQuery, setSearchQuery] = useState('');
  const debouncedSearch = useDebounce(searchQuery, 300);
  const [category, setCategory] = useState<'all' | UnitCategory>('all');
  const [dialog, setDialog] = useState<Dialog>(null);
  const [selectedUnit, setSelectedUnit] = useState<Unit | null>(null);
  const [formData, setFormData] = useState<UnitFormData>(emptyForm);
  const [members, setMembers] = useState<User[]>([]);
  const [isLoadingMembers, setIsLoadingMembers] = useState(false);
  const { isSubmitting, formError, setFormError, submit } = useFormSubmit();
  const close = () => setDialog(null);

  const query = debouncedSearch.trim().toLowerCase();
  const filtered = units.filter(
    (unit) =>
      (!query || unit.name.toLowerCase().includes(query) || unit.code.toLowerCase().includes(query) || unit.description?.toLowerCase().includes(query)) &&
      (category === 'all' || unit.category === category),
  );

  const open = (next: Dialog, unit: Unit | null) => {
    setSelectedUnit(unit);
    setFormError('');
    setDialog(next);
  };

  const handleEdit = (unit: Unit) => {
    setFormData({ name: unit.name, code: unit.code, description: unit.description || '', category: unit.category, parent_id: unit.parent_id ?? undefined });
    open('edit', unit);
  };

  const handleDetail = (unit: Unit) => {
    open('detail', unit);
    router.reload({
      only: ['members'],
      data: { unit: unit.id },
      onStart: () => setIsLoadingMembers(true),
      onSuccess: (page) => setMembers((page.props.members as User[]) ?? []),
      onError: () => setMembers([]),
      onFinish: () => setIsLoadingMembers(false),
    });
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!formData.name.trim() || !formData.code.trim()) {
      setFormError('Nama dan kode harus diisi');
      return;
    }
    const payload = { ...formData, description: formData.description || undefined };
    if (dialog === 'edit' && selectedUnit) {
      submit('put', `/admin/units/${selectedUnit.id}`, payload, close, 'Gagal mengupdate unit. Silakan coba lagi.');
    } else {
      submit('post', '/admin/units', payload, close, 'Gagal membuat unit. Silakan coba lagi.');
    }
  };

  const handleConfirmDelete = () => {
    if (!selectedUnit) return;
    router.delete(appPath(`/admin/units/${selectedUnit.id}`), { preserveState: true, preserveScroll: true, onFinish: close });
  };

  return (
    <RoleLayout>
      <div className="container mx-auto px-2 py-2 sm:px-4 sm:py-4">
        <div className="mb-4 sm:mb-6">
          <h1 className="text-xl font-semibold tracking-tight text-foreground sm:text-[28px]">Manajemen Unit</h1>
          <p className="mt-0.5 text-[13px] text-muted-foreground">Kelola unit organisasi dalam sistem</p>
        </div>

        <div className="mb-6 space-y-4">
          <div className="flex w-full items-center gap-2">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
              <Input
                type="text"
                placeholder="Cari unit..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="h-11 w-full rounded-xl border-gray-200 bg-white pl-10 text-sm shadow-sm focus:ring-blue-500"
              />
            </div>
            <Button
              onClick={() => {
                setFormData(emptyForm);
                open('create', null);
              }}
              className="flex h-11 items-center gap-2 whitespace-nowrap rounded-xl bg-blue-600 px-6 text-sm font-semibold text-white shadow-sm hover:bg-blue-700"
            >
              <Plus className="h-5 w-5" />
              <span>Tambah Unit</span>
            </Button>
          </div>
          <div className="flex flex-col items-start gap-4 pt-1 md:flex-row md:items-center">
            <SegmentedControl
              ariaLabel="Filter kategori unit"
              value={category}
              onChange={(value) => setCategory(value as 'all' | UnitCategory)}
              options={[{ value: 'all', label: 'Semua Kategori' }, ...UNIT_CATEGORIES.map((c) => ({ value: c.value, label: c.label }))]}
            />
          </div>
        </div>

        <div className="relative overflow-hidden rounded-2xl border border-black/[0.06] bg-white shadow-[0_1px_2px_rgb(0_0_0/0.04)]">
          <div className="max-w-full overflow-x-auto">
            <UnitTable
              units={filtered}
              searching={Boolean(debouncedSearch)}
              onDetail={handleDetail}
              onEdit={handleEdit}
              onDelete={(unit) => open('delete', unit)}
            />
          </div>
        </div>

        <UnitFormDialog
          open={dialog === 'create' || dialog === 'edit'}
          onOpenChange={(value) => !value && close()}
          editing={selectedUnit}
          isEdit={dialog === 'edit'}
          units={units}
          formData={formData}
          setFormData={setFormData}
          onSubmit={handleSubmit}
          isSubmitting={isSubmitting}
          error={formError}
        />

        <UnitDetailDialog
          open={dialog === 'detail'}
          onOpenChange={(value) => !value && close()}
          unit={selectedUnit}
          members={members}
          isLoading={isLoadingMembers}
        />

        <ConfirmDeleteDialog
          open={dialog === 'delete'}
          onOpenChange={(value) => !value && close()}
          title="Hapus Unit"
          description={
            <>
              Apakah Anda yakin ingin menghapus unit <strong>{selectedUnit?.name}</strong>? Tindakan ini tidak dapat dibatalkan.
            </>
          }
          onConfirm={handleConfirmDelete}
        />
      </div>
    </RoleLayout>
  );
}

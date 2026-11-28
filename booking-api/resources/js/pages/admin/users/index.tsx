import { useState, type FormEvent } from 'react';
import { router } from '@inertiajs/react';
import { Plus, Search } from 'lucide-react';
import RoleLayout from '@/layouts/RoleLayout';
import { Button } from '@/components/ui/button/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ConfirmDeleteDialog } from '@/components/common/ConfirmDeleteDialog';
import { useFormSubmit } from '@/hooks/useFormSubmit';
import { useUrlFilters } from '@/hooks/useUrlFilters';
import { appPath } from '@/lib/http';
import { UserFormDialog, type UserFormData } from '@/features/admin-users/UserFormDialog';
import { UserTable } from '@/features/admin-users/UserTable';
import { UserPagination } from '@/features/admin-users/UserPagination';
import type { Role, Unit, User } from '@/types/admin';

interface Props {
  users: User[];
  pagination: { current_page: number; last_page: number; per_page: number; total: number };
  filters: { search: string; role_id: string; unit_id: string; page: number };
  roles: Role[];
  units: Pick<Unit, 'id' | 'name' | 'code'>[];
}

type Dialog = 'create' | 'edit' | 'delete' | null;

export default function UsersPage({ users, pagination, filters: initial, roles, units }: Props) {
  const [filters, setFilters, applied] = useUrlFilters(initial, ['users', 'pagination', 'filters'], 500);
  const [expandedUserId, setExpandedUserId] = useState<number | null>(null);
  const [dialog, setDialog] = useState<Dialog>(null);
  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  const [formData, setFormData] = useState<UserFormData>({ name: '', email: '', password: '', role_id: 0, unit_id: 0 });
  const { isSubmitting, formError, setFormError, submit } = useFormSubmit();
  const close = () => setDialog(null);

  // Filter/halaman berubah → kembali ke halaman 1 dan tutup baris detail.
  const changeFilter = (patch: Partial<Props['filters']>) => {
    setExpandedUserId(null);
    setFilters({ page: 1, ...patch });
  };

  const handleCreate = () => {
    setFormData({ name: '', email: '', password: '', role_id: roles[0]?.id || 0, unit_id: units[0]?.id || 0 });
    setFormError('');
    setDialog('create');
  };

  const handleEdit = (user: User) => {
    setSelectedUser(user);
    setFormData({ name: user.name, email: user.email, password: '', role_id: user.role_id, unit_id: user.unit_id });
    setFormError('');
    setDialog('edit');
  };

  const handleSubmitCreate = (event: FormEvent) => {
    event.preventDefault();
    if (!formData.name.trim() || !formData.email.trim() || !formData.password.trim()) {
      setFormError('Semua field harus diisi');
      return;
    }
    submit('post', '/admin/users', { ...formData }, close, 'Gagal membuat user. Silakan coba lagi.');
  };

  const handleSubmitEdit = (event: FormEvent) => {
    event.preventDefault();
    if (!selectedUser) return;
    if (!formData.name.trim() || !formData.email.trim()) {
      setFormError('Nama dan email harus diisi');
      return;
    }
    const { password, ...rest } = formData;
    submit('put', `/admin/users/${selectedUser.id}`, password.trim() ? formData : rest, close, 'Gagal mengupdate user. Silakan coba lagi.');
  };

  const handleConfirmDelete = () => {
    if (!selectedUser) return;
    router.delete(appPath(`/admin/users/${selectedUser.id}`), { preserveState: true, preserveScroll: true, onFinish: close });
  };

  const isFiltered = Boolean(applied.search) || applied.role_id !== 'all' || applied.unit_id !== 'all';

  return (
    <RoleLayout>
      <div className="container mx-auto max-w-7xl px-2 py-2 sm:px-4 sm:py-4">
        <div className="mb-4 sm:mb-6">
          <h1 className="text-xl font-semibold tracking-tight text-foreground sm:text-[28px]">Manajemen Pengguna</h1>
          <p className="mt-0.5 text-[13px] text-muted-foreground">Kelola pengguna sistem peminjaman ruang</p>
        </div>

        <div className="mb-4 space-y-3 sm:mb-6">
          <div className="flex w-full items-center gap-2">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
              <Input
                type="text"
                placeholder="Cari user..."
                value={filters.search}
                onChange={(e) => changeFilter({ search: e.target.value })}
                className="h-11 w-full rounded-xl border-gray-200 bg-white pl-10 text-sm shadow-sm focus:ring-blue-500"
              />
            </div>
            <Button
              onClick={handleCreate}
              className="flex h-11 items-center gap-2 whitespace-nowrap rounded-xl bg-blue-600 px-6 text-sm font-semibold text-white shadow-sm hover:bg-blue-700"
            >
              <Plus className="h-5 w-5" />
              <span>Tambah Pengguna</span>
            </Button>
          </div>
          <div className="flex flex-row gap-2">
            <Select value={filters.role_id} onValueChange={(role_id) => changeFilter({ role_id })}>
              <SelectTrigger className="h-9 text-xs sm:h-10 sm:text-sm">
                <SelectValue placeholder="Filter Role" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Semua Role</SelectItem>
                {roles.map((role) => (
                  <SelectItem key={role.id} value={role.id.toString()}>{role.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={filters.unit_id} onValueChange={(unit_id) => changeFilter({ unit_id })}>
              <SelectTrigger className="h-9 text-xs sm:h-10 sm:text-sm">
                <SelectValue placeholder="Filter Unit" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Semua Unit</SelectItem>
                {units.map((unit) => (
                  <SelectItem key={unit.id} value={unit.id.toString()}>{unit.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="relative overflow-hidden rounded-2xl border border-black/[0.06] bg-white shadow-[0_1px_2px_rgb(0_0_0/0.04)]">
          <div className="overflow-x-auto">
            <UserTable
              users={users}
              offset={(pagination.current_page - 1) * pagination.per_page}
              filtered={isFiltered}
              expandedUserId={expandedUserId}
              onToggle={(id) => setExpandedUserId((current) => (current === id ? null : id))}
              onEdit={handleEdit}
              onDelete={(user) => {
                setSelectedUser(user);
                setDialog('delete');
              }}
            />
          </div>
        </div>

        <UserPagination
          currentPage={pagination.current_page}
          totalPages={pagination.last_page}
          totalItems={pagination.total}
          perPage={pagination.per_page}
          shown={users.length}
          onPage={(page) => {
            setExpandedUserId(null);
            setFilters({ page });
          }}
        />

        <UserFormDialog
          open={dialog === 'create' || dialog === 'edit'}
          onOpenChange={(open) => !open && close()}
          isEdit={dialog === 'edit'}
          description={selectedUser?.email}
          formData={formData}
          setFormData={setFormData}
          roles={roles}
          units={units}
          onSubmit={dialog === 'edit' ? handleSubmitEdit : handleSubmitCreate}
          isSubmitting={isSubmitting}
          error={formError}
        />

        <ConfirmDeleteDialog
          open={dialog === 'delete'}
          onOpenChange={(open) => !open && close()}
          title="Hapus Pengguna"
          description={
            <>
              Apakah Anda yakin ingin menghapus user <strong>{selectedUser?.name}</strong>? Tindakan ini tidak dapat dibatalkan.
            </>
          }
          onConfirm={handleConfirmDelete}
        />
      </div>
    </RoleLayout>
  );
}

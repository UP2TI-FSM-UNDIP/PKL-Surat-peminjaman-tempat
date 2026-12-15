import { createFileRoute } from '@tanstack/react-router';
import { Fragment, useEffect, useState, useCallback, useSyncExternalStore } from 'react';
import { AxiosError } from 'axios';
import { userService, type User } from '@/services/user.service';
import { roleService, type Role } from '@/services/role.service';
import { unitService, type Unit } from '@/services/unit.service';
import { Button } from '@/components/ui/button/button';
import { Input } from '@/components/ui/input';
import { Plus, Pencil, Trash2, Search, ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Field, FormDialog, FormSection } from '@/components/common/FormDialog';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import type { UpdateUserData } from '@/services/user.service';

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

/** Media query breakpoint Tailwind (rem, sesuai skala bawaan Tailwind). */
const BREAKPOINT_QUERY: Record<Breakpoint, string> = {
  sm: '(min-width: 40rem)',
  md: '(min-width: 48rem)',
  lg: '(min-width: 64rem)',
  xl: '(min-width: 80rem)',
  '2xl': '(min-width: 96rem)',
};

const hasMatchMedia = () =>
  typeof window !== 'undefined' && typeof window.matchMedia === 'function';

const subscribeBreakpoints = (onChange: () => void) => {
  if (!hasMatchMedia()) return () => {};
  const queries = Object.values(BREAKPOINT_QUERY).map((query) => window.matchMedia(query));
  queries.forEach((query) => query.addEventListener('change', onChange));
  return () => queries.forEach((query) => query.removeEventListener('change', onChange));
};

const getVisibleColumnCount = () => {
  if (!hasMatchMedia()) return 2;
  return 2 + Object.values(COLUMN_BREAKPOINT).filter((bp) => window.matchMedia(BREAKPOINT_QUERY[bp]).matches).length;
};

/**
 * Jumlah kolom yang sedang terlihat (Nama + Aksi + kolom opsional yang sudah tampil).
 * Dipakai sebagai colSpan baris kosong/detail: dengan `table-fixed`, colSpan yang melebihi
 * kolom terlihat membuat kolom grid kosong yang ikut membagi lebar tabel.
 */
const useVisibleColumnCount = () =>
  useSyncExternalStore(subscribeBreakpoints, getVisibleColumnCount);

const formatTanggal = (value: string) =>
  new Date(value).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });

export const Route = createFileRoute('/admin/users/')({
  component: RouteComponent,
});

function RouteComponent() {
  const visibleColumnCount = useVisibleColumnCount();
  const [users, setUsers] = useState<User[]>([]);
  const [roles, setRoles] = useState<Role[]>([]);
  const [units, setUnits] = useState<Unit[]>([]);
  const [isInitialLoading, setIsInitialLoading] = useState(true);
  const [isFetching, setIsFetching] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedSearchQuery, setDebouncedSearchQuery] = useState('');
  const [selectedRoleId, setSelectedRoleId] = useState<string>('all');
  const [selectedUnitId, setSelectedUnitId] = useState<string>('all');

  // Pagination states
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalItems, setTotalItems] = useState(0);

  // Modal states
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);

  // Baris pengguna yang panel detailnya terbuka (hanya satu sekaligus)
  const [expandedUserId, setExpandedUserId] = useState<number | null>(null);

  // Form states
  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: '',
    role_id: 0,
    unit_id: 0,
  });
  const [formError, setFormError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Debounce search query
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearchQuery(searchQuery);
    }, 500);

    return () => clearTimeout(timer);
  }, [searchQuery]);

  // Reset to page 1 when filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [debouncedSearchQuery, selectedRoleId, selectedUnitId]);

  // Tutup detail saat pindah halaman atau filter berubah, karena baris yang terbuka bisa tidak tampil lagi.
  useEffect(() => {
    setExpandedUserId(null);
  }, [currentPage, debouncedSearchQuery, selectedRoleId, selectedUnitId]);

  // Daftar pengguna (mengikuti halaman & filter). Juga dipanggil ulang setelah
  // tambah/ubah/hapus pengguna.
  const fetchData = useCallback(async () => {
    try {
      setIsFetching(true);
      setError(null);

      // Fetch users with filters and pagination
      const response = await userService.getUsers({
        page: currentPage,
        search: debouncedSearchQuery,
        role_id: selectedRoleId,
        unit_id: selectedUnitId,
        per_page: 10,
      });

      setUsers(response.users);
      setCurrentPage(response.meta.current_page);
      setTotalPages(response.meta.last_page);
      setTotalItems(response.meta.total);
    } catch (err) {
      console.error('Failed to fetch data:', err);
      const error = err as AxiosError<{ message: string }>;
      setError(
        error.response?.data?.message ||
        'Gagal memuat data. Silakan coba lagi.',
      );
    } finally {
      setIsFetching(false);
      setIsInitialLoading(false);
    }
  }, [currentPage, debouncedSearchQuery, selectedRoleId, selectedUnitId]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // Pilihan role & unit untuk filter/form cukup dimuat sekali
  useEffect(() => {
    Promise.all([roleService.getRoles(), unitService.getUnits()])
      .then(([rolesData, unitsData]) => {
        setRoles(rolesData);
        setUnits(unitsData);
      })
      .catch((err) => console.error('Failed to fetch roles/units:', err));
  }, []);

  const handleCreate = () => {
    setFormData({
      name: '',
      email: '',
      password: '',
      role_id: roles[0]?.id || 0,
      unit_id: units[0]?.id || 0,
    });
    setFormError('');
    setIsCreateModalOpen(true);
  };

  const handleEdit = (user: User) => {
    setSelectedUser(user);
    setFormData({
      name: user.name,
      email: user.email,
      password: '',
      role_id: user.role_id,
      unit_id: user.unit_id,
    });
    setFormError('');
    setIsEditModalOpen(true);
  };

  const handleDelete = (user: User) => {
    setSelectedUser(user);
    setIsDeleteDialogOpen(true);
  };

  const toggleExpanded = (userId: number) => {
    setExpandedUserId((current) => (current === userId ? null : userId));
  };

  const handleSubmitCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    if (
      !formData.name.trim() ||
      !formData.email.trim() ||
      !formData.password.trim()
    ) {
      setFormError('Semua field harus diisi');
      return;
    }

    try {
      setIsSubmitting(true);
      await userService.createUser(formData);
      setIsCreateModalOpen(false);
      fetchData();
    } catch (err) {
      console.error('Failed to create user:', err);
      const error = err as AxiosError<{ message: string }>;
      setFormError(
        error.response?.data?.message ||
        'Gagal membuat user. Silakan coba lagi.',
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSubmitEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    if (!selectedUser) return;

    if (!formData.name.trim() || !formData.email.trim()) {
      setFormError('Nama dan email harus diisi');
      return;
    }

    try {
      setIsSubmitting(true);
      const updateData: UpdateUserData = {
        name: formData.name,
        email: formData.email,
        role_id: formData.role_id,
        unit_id: formData.unit_id,
      };

      // Only include password if it's not empty
      if (formData.password.trim()) {
        updateData.password = formData.password;
      }

      await userService.updateUser(selectedUser.id, updateData);
      setIsEditModalOpen(false);
      fetchData();
    } catch (err) {
      console.error('Failed to update user:', err);
      const error = err as AxiosError<{ message: string }>;
      setFormError(
        error.response?.data?.message ||
        'Gagal mengupdate user. Silakan coba lagi.',
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!selectedUser) return;

    try {
      await userService.deleteUser(selectedUser.id);
      setIsDeleteDialogOpen(false);
      fetchData();
    } catch (err) {
      console.error('Failed to delete user:', err);
      const error = err as AxiosError<{ message: string }>;
      alert(
        error.response?.data?.message ||
        'Gagal menghapus user. Silakan coba lagi.',
      );
    }
  };

  const renderUserFields = (isEdit: boolean) => {
    const prefix = isEdit ? 'edit-' : '';
    return (
      <>
        <FormSection title='Akun'>
          <Field label='Nama' htmlFor={`${prefix}name`} required wide>
            <Input id={`${prefix}name`} value={formData.name} onChange={(e) => setFormData({ ...formData, name: e.target.value })} placeholder='Nama lengkap' required />
          </Field>
          <Field label='Email' htmlFor={`${prefix}email`} required>
            <Input id={`${prefix}email`} type='email' value={formData.email} onChange={(e) => setFormData({ ...formData, email: e.target.value })} placeholder='email@example.com' required />
          </Field>
          <Field label='Password' htmlFor={`${prefix}password`} required={!isEdit} hint={isEdit ? 'Kosongkan bila tidak diubah.' : 'Minimal 8 karakter.'}>
            <Input id={`${prefix}password`} type='password' autoComplete='new-password' value={formData.password} onChange={(e) => setFormData({ ...formData, password: e.target.value })} placeholder='••••••••' required={!isEdit} />
          </Field>
        </FormSection>
        <FormSection title='Peran & unit'>
          <Field label='Role' htmlFor={`${prefix}role_id`} required>
            <Select value={formData.role_id.toString()} onValueChange={(value) => setFormData({ ...formData, role_id: Number(value) })}>
              <SelectTrigger id={`${prefix}role_id`} className='w-full'>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {roles.map((role) => (
                  <SelectItem key={role.id} value={role.id.toString()}>{role.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <Field label='Unit' htmlFor={`${prefix}unit_id`} required>
            <Select value={formData.unit_id.toString()} onValueChange={(value) => setFormData({ ...formData, unit_id: Number(value) })}>
              <SelectTrigger id={`${prefix}unit_id`} className='w-full'>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {units.map((unit) => (
                  <SelectItem key={unit.id} value={unit.id.toString()}>{unit.name} ({unit.code})</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
        </FormSection>
      </>
    );
  };

  if (isInitialLoading) {
    return (
      <div className='flex items-center justify-center min-h-[400px]'>
        <div className='text-center'>
          <div className='animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto'></div>
          <p className='mt-4 text-gray-600 font-medium'>Memuat data pengguna...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className='flex items-center justify-center min-h-screen'>
        <div className='text-center'>
          <p className='text-red-600 mb-4'>{error}</p>
          <Button onClick={fetchData}>Coba Lagi</Button>
        </div>
      </div>
    );
  }

  return (
    <div className='container mx-auto px-2 sm:px-4 py-2 sm:py-4 max-w-7xl'>
      {/* Header */}
      <div className='mb-4 sm:mb-6'>
        <h1 className='font-semibold tracking-tight text-foreground text-[1.75rem]'>
          Manajemen Pengguna
        </h1>
        <p className='mt-0.5 text-[0.8125rem] text-muted-foreground'>
          Kelola pengguna sistem peminjaman ruang
        </p>
      </div>

      {/* Actions Bar */}
      <div className='space-y-3 mb-4 sm:mb-6'>
        <div className='flex items-center gap-2 w-full'>
          <div className='relative flex-1'>
            <Search className='absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400' />
            <Input
              type='text'
              placeholder='Cari user...'
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className='pl-10 text-sm h-11 border-gray-200 focus:ring-blue-500 rounded-xl shadow-sm w-full bg-white'
            />
          </div>
          <Button
            onClick={handleCreate}
            className='whitespace-nowrap h-11 px-6 text-sm font-semibold bg-blue-600 hover:bg-blue-700 text-white rounded-xl shadow-sm flex items-center gap-2'
          >
            <Plus className='h-5 w-5' />
            <span>Tambah Pengguna</span>
          </Button>
        </div>
        <div className='flex flex-row gap-2'>
          <Select value={selectedRoleId} onValueChange={setSelectedRoleId}>
            <SelectTrigger className='h-9 sm:h-10 text-sm'>
              <SelectValue placeholder='Filter Role' />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value='all'>Semua Role</SelectItem>
              {roles.map((role) => (
                <SelectItem key={role.id} value={role.id.toString()}>
                  {role.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={selectedUnitId} onValueChange={setSelectedUnitId}>
            <SelectTrigger className='h-9 sm:h-10 text-sm'>
              <SelectValue placeholder='Filter Unit' />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value='all'>Semua Unit</SelectItem>
              {units.map((unit) => (
                <SelectItem key={unit.id} value={unit.id.toString()}>
                  {unit.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Table Section */}
      <div className='bg-white rounded-2xl border border-black/[0.06] shadow-[0_1px_2px_rgb(0_0_0/0.04)] overflow-hidden relative'>
        {/* Subtle Loading Overlay for Updates */}
        {isFetching && !isInitialLoading && (
          <div className='absolute inset-0 bg-white/50 backdrop-blur-[1px] z-10 flex items-center justify-center'>
            <div className='bg-white px-4 py-2 rounded-full shadow-lg flex items-center gap-2 border border-gray-100'>
              <div className='animate-spin rounded-full h-4 w-4 border-b-2 border-blue-600'></div>
              <span className='text-xs font-medium text-gray-600'>Memperbarui data...</span>
            </div>
          </div>
        )}

        <Table className='table-fixed'>
          <TableHeader>
            <TableRow>
              <TableHead className={`${SHOW_FROM[COLUMN_BREAKPOINT.no].column} w-12 px-2 text-center`}>No</TableHead>
              <TableHead>Nama</TableHead>
              <TableHead className={SHOW_FROM[COLUMN_BREAKPOINT.email].column}>Email</TableHead>
              <TableHead className={SHOW_FROM[COLUMN_BREAKPOINT.role].column}>Role</TableHead>
              <TableHead className={SHOW_FROM[COLUMN_BREAKPOINT.unit].column}>Unit</TableHead>
              <TableHead className={`${SHOW_FROM[COLUMN_BREAKPOINT.status].column} w-24 px-2`}>Status</TableHead>
              <TableHead className='w-32 text-center'>Aksi</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {users.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={visibleColumnCount}
                  className='text-center text-gray-500 h-32'
                >
                  {debouncedSearchQuery ||
                    selectedRoleId !== 'all' ||
                    selectedUnitId !== 'all'
                    ? 'Tidak ada user yang sesuai dengan filter'
                    : 'Belum ada user'}
                </TableCell>
              </TableRow>
            ) : (
              users.map((user, index) => {
                const isExpanded = expandedUserId === user.id;
                const unitLabel = user.unit ? `${user.unit.name} (${user.unit.code})` : null;
                const roleBadge = (
                  <span className='inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-700'>
                    {user.role?.name || '-'}
                  </span>
                );
                const statusBadge = (
                  <span className='inline-flex rounded-full bg-[#e8f8ee] px-2 py-0.5 text-xs font-medium text-[#1f8a4c]'>
                    {user.status || 'Aktif'}
                  </span>
                );
                // Isi detail: kolom yang sedang tersembunyi + data yang memang hanya ada di detail.
                const detailItems: Array<[string, React.ReactNode, string]> = [
                  ['Role', roleBadge, SHOW_FROM[COLUMN_BREAKPOINT.role].detail],
                  ['Unit', unitLabel, SHOW_FROM[COLUMN_BREAKPOINT.unit].detail],
                  ['Status', statusBadge, SHOW_FROM[COLUMN_BREAKPOINT.status].detail],
                  ['Terdaftar', formatTanggal(user.created_at), ''],
                  ['Diperbarui', formatTanggal(user.updated_at), ''],
                ];
                // Hentikan klik tombol aksi agar tidak ikut men-toggle baris.
                const stop = (action: () => void) => (e: React.MouseEvent) => {
                  e.stopPropagation();
                  action();
                };
                return (
                  <Fragment key={user.id}>
                    <TableRow
                      onClick={() => {
                        if (window.getSelection()?.toString()) return;
                        toggleExpanded(user.id);
                      }}
                      className={`cursor-pointer ${isExpanded ? 'border-b-0 bg-muted/40 hover:bg-muted/40' : ''}`}
                    >
                      <TableCell className={`${SHOW_FROM[COLUMN_BREAKPOINT.no].column} px-2 font-medium text-center text-sm`}>
                        {(currentPage - 1) * 10 + index + 1}
                      </TableCell>
                      <TableCell className='whitespace-normal text-sm font-medium text-gray-900'>
                        <div className='break-words'>{user.name}</div>
                        <div className={`${SHOW_FROM[COLUMN_BREAKPOINT.email].detail} break-all text-xs font-normal text-gray-500 mt-0.5`}>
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
                      <TableCell className='px-2'>
                        <div className='flex items-center justify-center gap-1'>
                          <Button
                            variant='ghost'
                            size='sm'
                            onClick={stop(() => toggleExpanded(user.id))}
                            aria-expanded={isExpanded}
                            aria-label={isExpanded ? 'Sembunyikan detail' : 'Lihat detail'}
                            className='h-8 w-8 p-0'
                          >
                            <ChevronDown className={`h-4 w-4 transition-transform ${isExpanded ? 'rotate-180' : ''}`} />
                          </Button>
                          <Button
                            variant='ghost'
                            size='sm'
                            onClick={stop(() => handleEdit(user))}
                            aria-label='Edit pengguna'
                            className='h-8 w-8 p-0'
                          >
                            <Pencil className='h-4 w-4' />
                          </Button>
                          <Button
                            variant='ghost'
                            size='sm'
                            onClick={stop(() => handleDelete(user))}
                            aria-label='Hapus pengguna'
                            className='h-8 w-8 p-0 text-red-600 hover:text-red-700 hover:bg-red-50'
                          >
                            <Trash2 className='h-4 w-4' />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                    <TableRow className={`bg-muted/40 hover:bg-muted/40 ${isExpanded ? '' : 'border-b-0'}`} inert={!isExpanded}>
                      <TableCell colSpan={visibleColumnCount} className='whitespace-normal p-0'>
                        <div
                          className={`grid transition-[grid-template-rows,opacity] duration-200 ease-out ${
                            isExpanded ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'
                          }`}
                        >
                          <div className='overflow-hidden'>
                            <dl className='grid grid-cols-2 md:grid-cols-4 gap-x-4 gap-y-3 px-4 py-3 sm:px-6'>
                              {detailItems.map(([label, value, hideClass]) => (
                                <div key={label} className={`min-w-0 ${hideClass}`}>
                                  <dt className='text-[0.6875rem] font-medium uppercase tracking-wide text-muted-foreground'>{label}</dt>
                                  <dd className='mt-0.5 break-words text-sm font-medium text-foreground'>{value || '—'}</dd>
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
      </div>

      {/* Pagination Controls */}
      <div className='mt-4 flex flex-col sm:flex-row items-center justify-between gap-4 bg-white px-4 py-3 rounded-2xl border border-black/[0.06] shadow-[0_1px_2px_rgb(0_0_0/0.04)]'>
        <div className='flex flex-col sm:flex-row items-center gap-3 sm:gap-6'>
          <div className='text-sm text-gray-600 font-medium'>
            Menampilkan{' '}
            <span className='font-bold text-blue-600'>
              {users.length > 0 ? (currentPage - 1) * 10 + 1 : 0}
            </span>{' '}
            -{' '}
            <span className='font-bold text-blue-600'>
              {Math.min(currentPage * 10, totalItems)}
            </span>{' '}
            dari <span className='font-bold text-blue-600'>{totalItems}</span> entri
          </div>
        </div>
        <div className='flex items-center gap-1 sm:gap-2'>
          <Button
            variant='outline'
            size='sm'
            onClick={() => setCurrentPage((prev) => Math.max(prev - 1, 1))}
            disabled={currentPage === 1 || isFetching}
            className='h-8 px-2 sm:px-3 text-sm border-gray-200 hover:bg-gray-50'
          >
            <ChevronLeft className='h-4 w-4 mr-1 sm:mr-2' />
            Prev
          </Button>

          {/* Page numbers */}
          <div className='hidden md:flex items-center gap-1'>
            {Array.from({ length: totalPages }, (_, i) => i + 1)
              .filter((page) => {
                return (
                  page === 1 ||
                  page === totalPages ||
                  Math.abs(page - currentPage) <= 1
                );
              })
              .map((page, index, array) => (
                <div key={page} className='flex items-center gap-1'>
                  {index > 0 && array[index - 1] !== page - 1 && (
                    <span className='text-gray-400 px-1'>...</span>
                  )}
                  <Button
                    variant={currentPage === page ? 'default' : 'outline'}
                    size='sm'
                    onClick={() => setCurrentPage(page)}
                    className={`h-8 w-8 text-xs font-medium ${currentPage === page
                      ? 'bg-blue-600 hover:bg-blue-700'
                      : 'border-gray-200 hover:bg-gray-50'
                      }`}
                  >
                    {page}
                  </Button>
                </div>
              ))}
          </div>

          <Button
            variant='outline'
            size='sm'
            onClick={() =>
              setCurrentPage((prev) => Math.min(prev + 1, totalPages))
            }
            disabled={currentPage === totalPages || isFetching}
            className='h-8 px-2 sm:px-3 text-sm border-gray-200 hover:bg-gray-50'
          >
            Next
            <ChevronRight className='h-4 w-4 ml-1 sm:ml-2' />
          </Button>
        </div>
      </div>

      {/* Create User Modal */}
      <FormDialog
        open={isCreateModalOpen}
        onOpenChange={setIsCreateModalOpen}
        title='Tambah pengguna'
        description='Lengkapi data akun pengguna baru.'
        size='md'
        onSubmit={handleSubmitCreate}
        submitLabel='Tambah'
        isSubmitting={isSubmitting}
        error={formError}
      >
        {renderUserFields(false)}
      </FormDialog>

      {/* Edit User Modal */}
      <FormDialog
        open={isEditModalOpen}
        onOpenChange={setIsEditModalOpen}
        title='Edit pengguna'
        description={selectedUser?.email}
        size='md'
        onSubmit={handleSubmitEdit}
        isSubmitting={isSubmitting}
        error={formError}
      >
        {renderUserFields(true)}
      </FormDialog>

      {/* Delete Confirmation Dialog */}
      <AlertDialog
        open={isDeleteDialogOpen}
        onOpenChange={setIsDeleteDialogOpen}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Hapus Pengguna</AlertDialogTitle>
            <AlertDialogDescription>
              Apakah Anda yakin ingin menghapus user{' '}
              <strong>{selectedUser?.name}</strong>? Tindakan ini tidak dapat
              dibatalkan.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Batal</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleConfirmDelete}
              className='bg-red-600 hover:bg-red-700'
            >
              Hapus
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

import { useState } from 'react';
import { Plus, Search } from 'lucide-react';
import RoleLayout from '@/layouts/RoleLayout';
import { Button } from '@/components/ui/button/button';
import { Input } from '@/components/ui/input';
import { FormDialog } from '@/components/common/FormDialog';
import { useDebounce } from '@/hooks/useDebounce';
import { RoomForm } from '@/features/rooms/RoomForm';
import { DetailRoomModal } from '@/features/rooms/DetailRoomModal';
import { DeleteRoomDialog } from '@/features/rooms/DeleteRoomDialog';
import { RoomEditWarnings } from '@/features/rooms/RoomEditWarnings';
import { RoomTable } from '@/features/rooms/RoomTable';
import { RoomFilters, type RoomFilterState } from '@/features/rooms/RoomFilters';
import { filterRooms } from '@/features/rooms/filterRooms';
import { useRoomActions } from '@/features/rooms/useRoomActions';
import type { Room } from '@/types/room';

export default function RoomsPage({ rooms }: { rooms: Room[] }) {
  const [filters, setFilters] = useState<RoomFilterState>({ search: '', status: 'all', capacity: 'all', weekday: 'all' });
  const debouncedSearch = useDebounce(filters.search, 300);
  const actions = useRoomActions();
  const { dialog, setDialog, selectedRoom, formData, setFormData } = actions;
  const filteredRooms = filterRooms(rooms, filters);
  const closeOn = (open: boolean) => !open && setDialog(null);

  const emptyMessage = debouncedSearch
    ? 'Tidak ada ruangan yang cocok dengan pencarian'
    : filters.weekday === 'yes'
      ? 'Belum ada ruang yang ditandai weekday. Centang "Boleh dibooking Senin–Jumat" di form ruang.'
      : filters.weekday === 'no'
        ? 'Semua ruang ditandai weekday.'
        : 'Belum ada data ruangan';

  return (
    <RoleLayout>
      <div className="container mx-auto px-2 py-2 sm:px-4 sm:py-4">
        <div className="mb-4 sm:mb-6">
          <h1 className="text-xl font-semibold tracking-tight text-foreground sm:text-[28px]">Manajemen Ruang</h1>
          <p className="mt-0.5 text-[13px] text-muted-foreground">Kelola data ruang yang tersedia untuk peminjaman</p>
        </div>

        <div className="mb-6 space-y-4">
          <div className="flex w-full items-center gap-2">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
              <Input
                type="text"
                placeholder="Cari ruangan..."
                value={filters.search}
                onChange={(e) => setFilters((current) => ({ ...current, search: e.target.value }))}
                className="h-11 w-full rounded-xl border-gray-200 bg-white pl-10 text-sm shadow-sm focus:ring-blue-500"
              />
            </div>
            <Button
              onClick={actions.handleCreate}
              className="flex h-11 items-center gap-2 whitespace-nowrap rounded-xl bg-blue-600 px-5 text-sm font-semibold text-white shadow-sm hover:bg-blue-700"
            >
              <Plus className="h-5 w-5" />
              <span>Tambah Ruang</span>
            </Button>
          </div>
          <RoomFilters filters={filters} onChange={(patch) => setFilters((current) => ({ ...current, ...patch }))} />
        </div>

        <div className="relative overflow-hidden rounded-2xl border border-black/[0.06] bg-white shadow-[0_1px_2px_rgb(0_0_0/0.04)]">
          <div className="max-w-full overflow-x-auto">
            <RoomTable
              rooms={filteredRooms}
              emptyMessage={emptyMessage}
              onDetail={actions.handleDetail}
              onEdit={actions.handleEdit}
              onDelete={actions.handleDelete}
            />
          </div>
        </div>

        <FormDialog
          open={dialog === 'create'}
          onOpenChange={closeOn}
          title="Tambah ruangan"
          description="Lengkapi data ruangan yang akan ditambahkan."
          onSubmit={actions.handleSubmitCreate}
          submitLabel="Tambah"
          isSubmitting={actions.isSubmitting}
          error={actions.formError}
        >
          <RoomForm rooms={rooms} formData={formData} setFormData={setFormData} onFileChange={actions.setRoomImage} imageFile={actions.roomImage} />
        </FormDialog>

        <FormDialog
          open={dialog === 'edit'}
          onOpenChange={closeOn}
          title="Edit ruangan"
          description={selectedRoom ? `${selectedRoom.code} · ${selectedRoom.name}` : undefined}
          onSubmit={actions.handleSubmitEdit}
          isSubmitting={actions.isSubmitting}
          error={actions.formError}
        >
          <div className="mb-4 space-y-2 empty:hidden">
            <RoomEditWarnings
              upcomingBookingCount={actions.upcomingBookingCount}
              status={formData.status}
              originalCode={selectedRoom?.code ?? ''}
              currentCode={formData.code}
            />
          </div>
          <RoomForm
            rooms={rooms}
            formData={formData}
            setFormData={setFormData}
            onFileChange={actions.setRoomImage}
            imageFile={actions.roomImage}
            showStatus
            roomId={selectedRoom?.id}
          />
        </FormDialog>

        <DetailRoomModal room={selectedRoom} isOpen={dialog === 'detail'} onClose={() => setDialog(null)} />
        <DeleteRoomDialog room={selectedRoom} isOpen={dialog === 'delete'} onClose={() => setDialog(null)} onConfirm={actions.handleConfirmDelete} />
      </div>
    </RoleLayout>
  );
}

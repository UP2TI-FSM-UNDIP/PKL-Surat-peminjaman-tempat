import { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import RoleLayout from '@/layouts/RoleLayout';
import { Input } from '@/components/ui/input';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { useUrlFilters } from '@/hooks/useUrlFilters';
import { BookingTable } from '@/features/admin-peminjaman/BookingTable';
import { BookingDetailModal } from '@/features/admin-peminjaman/BookingDetailModal';
import { OverdueBookings } from '@/features/admin-peminjaman/OverdueBookings';
import type { AdminBooking } from '@/types/admin';

interface Props {
  bookings: AdminBooking[];
  filters: { status: string; search: string };
}

function matches(item: AdminBooking, status: string, search: string): boolean {
  if (status !== 'ALL' && item.status !== status) return false;
  if (!search) return true;
  return [
    item.booked_by_user?.unit_code || '',
    item.booked_by_user?.name || '',
    item.room?.code || item.room?.name || '',
    item.booking_date,
    item.purpose || '',
  ]
    .join(' ')
    .toLowerCase()
    .includes(search.toLowerCase());
}

export default function AdminBookingsPage({ bookings, filters: initial }: Props) {
  const [filters, setFilters] = useUrlFilters(initial, ['filters']);
  const [selected, setSelected] = useState<AdminBooking | null>(null);
  const [isDetailOpen, setIsDetailOpen] = useState(false);

  const filtered = useMemo(() => bookings.filter((item) => matches(item, filters.status, filters.search)), [bookings, filters]);
  const today = new Date().toISOString().slice(0, 10);
  const overdue = bookings.filter((booking) => booking.status === 'APPROVED' && booking.booking_date < today);

  return (
    <RoleLayout>
      <div className="container mx-auto max-w-7xl px-2 py-2 sm:px-4 sm:py-4">
        <div className="mb-4 sm:mb-6">
          <h1 className="text-xl font-semibold tracking-tight text-foreground sm:text-[28px]">Daftar Peminjaman Ruangan</h1>
          <p className="mt-0.5 text-[13px] text-muted-foreground">Kelola data peminjaman ruangan</p>
        </div>

        <div className="mb-4 space-y-3 sm:mb-6">
          <div className="relative w-full">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
            <Input
              type="text"
              placeholder="Cari peminjaman..."
              value={filters.search}
              onChange={(e) => setFilters({ search: e.target.value })}
              className="h-11 w-full rounded-xl border-gray-200 bg-white pl-10 text-sm shadow-sm focus:ring-blue-500"
            />
          </div>
          <SegmentedControl
            ariaLabel="Filter status peminjaman"
            value={filters.status}
            onChange={(status) => setFilters({ status })}
            options={[
              { value: 'ALL', label: 'Semua Status' },
              { value: 'PENDING', label: 'Pending' },
              { value: 'APPROVED', label: 'Approved' },
            ]}
          />
        </div>

        <OverdueBookings bookings={overdue} />

        <div className="relative overflow-hidden rounded-2xl border border-black/[0.06] bg-white shadow-[0_1px_2px_rgb(0_0_0/0.04)]">
          <div className="overflow-x-auto">
            <BookingTable
              bookings={filtered}
              onDetail={(booking) => {
                setSelected(booking);
                setIsDetailOpen(true);
              }}
              search={filters.search}
              statusFilter={filters.status}
            />
          </div>
        </div>

        <div className="mt-4 flex items-center justify-between rounded-2xl border border-black/[0.06] bg-white px-4 py-3 shadow-[0_1px_2px_rgb(0_0_0/0.04)]">
          <div className="text-xs font-medium text-gray-600 sm:text-sm">
            Menampilkan <span className="font-bold text-blue-600">{filtered.length}</span> dari{' '}
            <span className="font-bold text-blue-600">{bookings.length}</span> entri
          </div>
        </div>

        <BookingDetailModal isOpen={isDetailOpen} onOpenChange={setIsDetailOpen} booking={selected} />
      </div>
    </RoleLayout>
  );
}

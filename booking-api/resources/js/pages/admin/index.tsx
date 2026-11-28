import { lazy, Suspense } from 'react';
import { router } from '@inertiajs/react';
import { Clock, DoorOpen, Users } from 'lucide-react';
import RoleLayout from '@/layouts/RoleLayout';
import { StatCard } from '@/components/common/StatCard';
import { appPath } from '@/lib/http';
import type { CalendarResponse } from '@/types/calendar';

// FullCalendar dimuat sebagai chunk terpisah setelah paint pertama.
const BookingCalendar = lazy(() => import('@/features/bookings/BookingCalendar'));

interface Props {
  stats: { pending_approvals: number; active_rooms: number; total_users: number };
  calendar: CalendarResponse;
}

export default function AdminDashboard({ stats, calendar }: Props) {
  const statCards = [
    {
      title: 'Pending Approval',
      value: String(stats.pending_approvals ?? 0),
      icon: Clock,
      textColor: 'text-yellow-600',
      bgLight: 'bg-yellow-50',
      onClick: () => router.get(appPath('/admin/peminjaman'), { status: 'PENDING', search: '' }),
    },
    {
      title: 'Total Ruangan Aktif',
      value: String(stats.active_rooms ?? 0),
      icon: DoorOpen,
      textColor: 'text-primary',
      bgLight: 'bg-accent',
      onClick: () => router.get(appPath('/admin/rooms')),
    },
    {
      title: 'Total User',
      value: String(stats.total_users ?? 0),
      icon: Users,
      textColor: 'text-green-600',
      bgLight: 'bg-green-50',
      onClick: () => router.get(appPath('/admin/users')),
    },
  ];

  return (
    <RoleLayout>
      <div className="mb-4">
        <h1 className="text-xl font-semibold tracking-tight text-gray-900">Dashboard</h1>
        <p className="text-[13px] text-gray-500">Ringkasan sistem peminjaman ruang FSM</p>
      </div>

      <div className="mb-4 grid grid-cols-3 gap-2 sm:gap-3">
        {statCards.map((stat) => (
          <StatCard key={stat.title} {...stat} />
        ))}
      </div>

      <Suspense fallback={<div className="h-[600px] animate-pulse rounded-2xl bg-muted/60" />}>
        <BookingCalendar data={calendar} />
      </Suspense>
    </RoleLayout>
  );
}

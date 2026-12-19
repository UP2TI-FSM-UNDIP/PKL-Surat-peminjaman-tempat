import { lazy, Suspense } from 'react';
import { router } from '@inertiajs/react';
import { ChevronRight } from 'lucide-react';
import RoleLayout from '@/layouts/RoleLayout';
import { useAuthUser } from '@/hooks/use-auth';
import { appPath } from '@/lib/http';
import { isPrimaryBorrower } from '@/lib/borrowerRoles';
import type { CalendarResponse } from '@/types/calendar';

// FullCalendar dimuat sebagai chunk terpisah setelah paint pertama.
const BookingCalendar = lazy(() => import('@/features/bookings/BookingCalendar'));

interface Props {
  approvalBase: string | null;
  stats: {
    total: number;
    approved: number;
    in_progress: number;
    needs_action: number;
    pending: number;
    processed: number;
  };
  calendar: CalendarResponse;
}

type Stat = { label: string; value: number | string; dot: string; hint?: string; alert?: boolean; go: () => void };

/** Ringkasan pengajuan dalam satu kartu tipis, dipisah garis — tidak menutupi kalender. */
function StatStrip({ stats }: { stats: Stat[] }) {
  return (
    <div className="grid grid-cols-2 overflow-hidden rounded-2xl border border-black/[0.06] bg-white shadow-[0_1px_2px_rgb(0_0_0/0.04)] lg:grid-cols-4">
      {stats.map((stat, index) => (
        <button
          key={stat.label}
          type="button"
          onClick={stat.go}
          className={`group flex items-center justify-between gap-2 border-black/[0.06] px-3.5 py-3 text-left transition-colors sm:gap-3 sm:px-5 sm:py-3.5 ${
            stat.alert ? 'bg-[#fff4f3] hover:bg-[#ffeceb]' : 'hover:bg-[#fafafb]'
          } ${index % 2 === 1 ? 'border-l' : ''} ${index >= 2 ? 'border-t lg:border-t-0' : ''} ${index === 2 ? 'lg:border-l' : ''}`}
        >
          <span className="min-w-0">
            <span className={`flex items-center gap-1.5 sm:gap-2 text-[0.8125rem] ${stat.alert ? 'font-semibold text-[var(--status-rejected-text)]' : 'text-muted-foreground'}`}>
              <span className={`size-2 shrink-0 rounded-full ${stat.dot} ${stat.alert ? 'animate-pulse' : ''}`} />
              <span className="truncate">{stat.label}</span>
            </span>
            {stat.hint && (
              <span className={`mt-0.5 flex items-center gap-0.5 truncate text-[0.6875rem] ${stat.alert ? 'text-[var(--status-rejected-text)]/80' : 'text-muted-foreground/80'}`}>
                {stat.hint} <ChevronRight className="size-3 transition-transform group-hover:translate-x-0.5" />
              </span>
            )}
          </span>
          <span className={`text-xl font-semibold tabular-nums tracking-tight ${stat.alert ? 'text-[var(--status-rejected-text)]' : 'text-foreground'}`}>{stat.value}</span>
        </button>
      ))}
    </div>
  );
}

export default function PeminjamDashboard({ approvalBase, stats: counts, calendar }: Props) {
  const user = useAuthUser();
  const primary = isPrimaryBorrower(user?.role?.slug);
  const go = (path: string, query?: Record<string, string>) => () => router.get(appPath(path), query ?? {});
  const toList = (status: string) => go('/peminjam/pinjam', status ? { status } : undefined);

  let stats: Stat[];
  if (approvalBase) {
    const { pending, processed } = counts;
    stats = [
      {
        label: 'Perlu tindakan',
        value: pending,
        dot: pending > 0 ? 'bg-[var(--status-rejected)]' : 'bg-[var(--status-approved)]',
        hint: pending > 0 ? 'Buka antrean' : 'Antrean kosong',
        alert: pending > 0,
        go: go(approvalBase),
      },
      { label: 'Sudah diproses', value: processed, dot: 'bg-[#0071e3]', hint: 'Lihat riwayat', go: go(`${approvalBase}/riwayat`) },
      { label: 'Pengajuan saya', value: counts.total, dot: 'bg-[#af52de]', hint: 'Lihat daftar', go: toList('') },
      { label: 'Pengajuan diproses', value: counts.in_progress, dot: 'bg-[var(--status-process)]', hint: 'Lihat daftar', go: toList('IN_PROGRESS') },
    ];
  } else {
    const needs = counts.needs_action;
    stats = [
      { label: 'Total pengajuan', value: counts.total, dot: 'bg-[#0071e3]', go: toList('') },
      { label: 'Disetujui', value: counts.approved, dot: 'bg-[var(--status-approved)]', go: toList('APPROVED') },
      { label: 'Sedang diproses', value: counts.in_progress, dot: 'bg-[var(--status-process)]', go: toList('IN_PROGRESS') },
      {
        label: 'Perlu tindakan',
        value: needs,
        dot: 'bg-[var(--status-rejected)]',
        hint: needs > 0 ? 'Lengkapi proposal' : undefined,
        alert: needs > 0,
        go: toList('DRAFT,REVISION'),
      },
    ];
  }

  return (
    <RoleLayout>
      <div className="space-y-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-foreground">{primary ? 'Dashboard' : 'Beranda'}</h1>
          <p className="text-muted-foreground text-[0.8125rem]">
            {approvalBase ? 'Antrean persetujuan & jadwal ruang.' : 'Pengajuan & jadwal ruang.'}
          </p>
        </div>

        <StatStrip stats={stats} />

        <Suspense fallback={<div className="h-[600px] animate-pulse rounded-2xl bg-muted/60" />}>
          <BookingCalendar data={calendar} />
        </Suspense>
      </div>
    </RoleLayout>
  );
}

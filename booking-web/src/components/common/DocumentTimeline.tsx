import { Check, CircleDot, Clock3, FastForward, FilePlus2, RotateCcw, Send, X } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';
import type { Document, DocumentLog } from '@/types/document';

type Tone = { dot: string; ring: string; label: string; icon: ReactNode };

const tone = {
  cancelled: {
    dot: 'bg-[var(--status-cancelled)]',
    ring: 'ring-[color-mix(in_srgb,var(--status-cancelled)_15%,transparent)]',
  },
  approved: {
    dot: 'bg-[var(--status-approved)]',
    ring: 'ring-[color-mix(in_srgb,var(--status-approved)_15%,transparent)]',
  },
  rejected: {
    dot: 'bg-[var(--status-rejected)]',
    ring: 'ring-[color-mix(in_srgb,var(--status-rejected)_15%,transparent)]',
  },
  process: {
    dot: 'bg-[var(--status-process)]',
    ring: 'ring-[color-mix(in_srgb,var(--status-process)_15%,transparent)]',
  },
  expired: {
    dot: 'bg-[var(--status-expired)]',
    ring: 'ring-[color-mix(in_srgb,var(--status-expired)_15%,transparent)]',
  },
};

const ACTIONS: Record<string, Tone> = {
  CREATED: { ...tone.cancelled, label: 'Reservasi dibuat', icon: <FilePlus2 className='size-3.5' /> },
  UPDATED: { ...tone.cancelled, label: 'Diperbarui', icon: <CircleDot className='size-3.5' /> },
  SUBMITTED: { dot: 'bg-primary', ring: 'ring-primary/15', label: 'Diajukan', icon: <Send className='size-3.5' /> },
  APPROVED: { ...tone.approved, label: 'Disetujui', icon: <Check className='size-3.5' /> },
  SKIPPED: { ...tone.cancelled, label: 'Dilewati otomatis', icon: <FastForward className='size-3.5' /> },
  REJECTED: { ...tone.rejected, label: 'Ditolak', icon: <X className='size-3.5' /> },
  REVISION: { ...tone.process, label: 'Diminta revisi', icon: <RotateCcw className='size-3.5' /> },
  RETURNED: { ...tone.process, label: 'Dikembalikan', icon: <RotateCcw className='size-3.5' /> },
  EXPIRED: { ...tone.expired, label: 'Kedaluwarsa', icon: <Clock3 className='size-3.5' /> },
  CANCELLED: { ...tone.cancelled, label: 'Dibatalkan', icon: <X className='size-3.5' /> },
};

/** Catatan otomatis dari sistem yang sama dengan label; tidak perlu ditampilkan ulang. */
const AUTO_NOTES = new Set(['reservasi dibuat', 'dokumen diajukan']);

function formatWhen(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }).replace(',', ' ·');
}

/**
 * Timeline vertikal riwayat dokumen: entri log yang sudah terjadi, lalu tahap
 * persetujuan yang sedang menunggu dan yang belum dimulai (dari workflow).
 */
export function DocumentTimeline({ document }: { document: Document }) {
  const logs: DocumentLog[] = [...(document.logs ?? [])].sort((a, b) => a.created_at.localeCompare(b.created_at));
  const steps = [...(document.workflow?.steps ?? [])].sort((a, b) => a.step_order - b.step_order);
  const inProgress = document.status === 'IN_PROGRESS';
  const pendingSteps = inProgress ? steps.filter((step) => step.step_order >= document.current_step_order) : [];

  type Item =
    | { kind: 'log'; log: DocumentLog }
    | { kind: 'step'; name: string; current: boolean; holder?: string };
  const items: Item[] = [
    ...logs.map((log) => ({ kind: 'log' as const, log })),
    ...pendingSteps.map((step) => ({
      kind: 'step' as const,
      name: step.step_name,
      current: step.step_order === document.current_step_order,
      holder: step.step_order === document.current_step_order ? document.current_holder?.name : undefined,
    })),
  ];

  if (items.length === 0) return <p className='text-[0.8125rem] text-muted-foreground'>Belum ada riwayat.</p>;

  return (
    <ol className='relative'>
      {items.map((item, index) => {
        const last = index === items.length - 1;
        if (item.kind === 'log') {
          const tone = ACTIONS[item.log.action] ?? ACTIONS.UPDATED;
          const who = item.log.user?.name;
          const role = item.log.user?.role?.name;
          return (
            <li key={`log-${item.log.id}`} className='relative flex gap-3 pb-5 last:pb-0'>
              {!last && <span aria-hidden='true' className='absolute top-7 bottom-0 left-[13px] w-px bg-border' />}
              <span className={cn('relative z-10 flex size-7 shrink-0 items-center justify-center rounded-full text-white ring-4', tone.dot, tone.ring)}>
                {tone.icon}
              </span>
              <div className='min-w-0 flex-1 pt-0.5'>
                <div className='flex flex-wrap items-baseline justify-between gap-x-3'>
                  <p className='text-[0.875rem] font-semibold text-foreground'>{tone.label}</p>
                  <time className='text-xs tabular-nums text-muted-foreground'>{formatWhen(item.log.created_at)}</time>
                </div>
                {(who || role) && (
                  <p className='text-[0.8125rem] text-muted-foreground'>
                    {who}{role && who ? ' · ' : ''}{role}
                  </p>
                )}
                {item.log.note && !AUTO_NOTES.has(item.log.note.trim().toLowerCase()) && (
                  <p className='mt-1.5 rounded-xl bg-muted/70 px-3 py-2 text-[0.8125rem] leading-5 text-foreground/90'>{item.log.note}</p>
                )}
              </div>
            </li>
          );
        }
        return (
          <li key={`step-${item.name}-${index}`} className='relative flex gap-3 pb-5 last:pb-0'>
            {!last && <span aria-hidden='true' className='absolute top-7 bottom-0 left-[13px] w-px border-l border-dashed border-border' />}
            <span
              className={cn(
                'relative z-10 flex size-7 shrink-0 items-center justify-center rounded-full',
                item.current ? 'bg-white text-primary ring-2 ring-primary' : 'bg-white text-[#c7c7cc] ring-1 ring-border',
              )}
            >
              {item.current && <span className='absolute inset-0 animate-ping rounded-full bg-primary/20' />}
              <Clock3 className='size-3.5' />
            </span>
            <div className='min-w-0 flex-1 pt-0.5'>
              <p className={cn('text-[0.875rem] font-semibold', item.current ? 'text-foreground' : 'text-muted-foreground')}>{item.name}</p>
              <p className='text-[0.8125rem] text-muted-foreground'>
                {item.current ? `Menunggu${item.holder ? ` ${item.holder}` : ''}` : 'Belum dimulai'}
              </p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}

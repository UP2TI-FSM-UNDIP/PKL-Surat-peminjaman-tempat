const STATUS_CONFIG: Record<string, { bg: string; text: string; label: string }> = {
    PENDING: {
        bg: 'bg-[color-mix(in_srgb,var(--status-process)_12%,transparent)]',
        text: 'text-[var(--status-process-text)]',
        label: 'Ditahan',
    },
    APPROVED: {
        bg: 'bg-[color-mix(in_srgb,var(--status-approved)_12%,transparent)]',
        text: 'text-[var(--status-approved-text)]',
        label: 'Approved',
    },
    REJECTED: {
        bg: 'bg-[color-mix(in_srgb,var(--status-rejected)_12%,transparent)]',
        text: 'text-[var(--status-rejected-text)]',
        label: 'Rejected',
    },
    CANCELLED: {
        bg: 'bg-[color-mix(in_srgb,var(--status-cancelled)_12%,transparent)]',
        text: 'text-[var(--status-cancelled-text)]',
        label: 'Cancelled',
    },
};

interface StatusBadgeProps {
    status: string;
}

export function StatusBadge({ status }: StatusBadgeProps) {
    const config = STATUS_CONFIG[status] || STATUS_CONFIG.PENDING;
    return (
        <span
            className={`px-2 py-1 rounded-full text-xs font-medium ${config.bg} ${config.text}`}
        >
            {config.label}
        </span>
    );
}

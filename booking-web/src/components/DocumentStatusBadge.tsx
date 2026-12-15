// File: src/components/DocumentStatusBadge.tsx
import React from 'react';
import type { Document } from '@/types/document'; // Pastikan path ini sesuai dengan file type Anda

export const DocumentStatusBadge: React.FC<{ doc: Document }> = ({ doc }) => {
  // Logic 1: Handle Status DRAFT / RESERVASI
  if (doc.status === 'DRAFT') {
    // Casting aman karena kita hanya cek property step
    const metaData = doc.meta_data as
      | Record<string, string | number | null | undefined>
      | undefined;
    const isReservation = metaData?.step === 'reservation';

    return (
      <span
        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
          isReservation
            ? 'bg-[color-mix(in_srgb,#ec4899_12%,transparent)] text-[#be185d]'
            : 'bg-gray-100 text-gray-800'
        }`}
      >
        {isReservation ? 'Reservasi' : 'Draft'}
      </span>
    );
  }

  // Logic 2: Config warna untuk status lain
  const statusConfig: Record<
    string,
    { bg: string; text: string; label: string }
  > = {
    IN_PROGRESS: {
      bg: 'bg-[color-mix(in_srgb,var(--status-process)_12%,transparent)]',
      text: 'text-[var(--status-process-text)]',
      label: 'Diproses',
    },
    APPROVED: {
      bg: 'bg-[color-mix(in_srgb,var(--status-approved)_12%,transparent)]',
      text: 'text-[var(--status-approved-text)]',
      label: 'Disetujui',
    },
    REJECTED: {
      bg: 'bg-[color-mix(in_srgb,var(--status-rejected)_12%,transparent)]',
      text: 'text-[var(--status-rejected-text)]',
      label: 'Ditolak',
    },
    REVISION: {
      bg: 'bg-[color-mix(in_srgb,var(--status-process)_12%,transparent)]',
      text: 'text-[var(--status-process-text)]',
      label: 'Perlu Revisi',
    },
    EXPIRED: {
      bg: 'bg-[color-mix(in_srgb,var(--status-expired)_12%,transparent)]',
      text: 'text-[var(--status-expired-text)]',
      label: 'Kedaluwarsa',
    },
    CANCELLED: {
      bg: 'bg-[color-mix(in_srgb,var(--status-cancelled)_12%,transparent)]',
      text: 'text-[var(--status-cancelled-text)]',
      label: 'Dibatalkan',
    },
  };

  const config = statusConfig[doc.status];

  // Fallback jika status tidak dikenal
  if (!config) {
    return (
      <span className='inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-800'>
        {doc.status}
      </span>
    );
  }

  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${config.bg} ${config.text}`}
    >
      {config.label}
    </span>
  );
};

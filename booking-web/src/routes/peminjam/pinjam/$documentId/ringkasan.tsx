import { createFileRoute, redirect } from '@tanstack/react-router';

export const Route = createFileRoute('/peminjam/pinjam/$documentId/ringkasan')({
  beforeLoad: ({ params }) => {
    throw redirect({
      to: '/peminjam/pinjam/$documentId/proposal',
      params: { documentId: params.documentId },
    });
  },
  component: () => null,
});

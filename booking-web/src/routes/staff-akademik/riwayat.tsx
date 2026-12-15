import { createFileRoute } from '@tanstack/react-router';
import { ApprovalHistoryPage } from '@/features/approvals/ApprovalHistoryPage';

export const Route = createFileRoute('/staff-akademik/riwayat')({
  component: () => <ApprovalHistoryPage detailRoute="/staff-akademik/$documentId" />,
});

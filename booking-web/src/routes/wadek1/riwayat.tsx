import { createFileRoute } from '@tanstack/react-router';
import { ApprovalHistoryPage } from '@/features/approvals/ApprovalHistoryPage';

export const Route = createFileRoute('/wadek1/riwayat')({
  component: () => <ApprovalHistoryPage detailRoute="/wadek1/$documentId" />,
});

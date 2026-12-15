import { createFileRoute } from '@tanstack/react-router';
import { ApprovalHistoryPage } from '@/features/approvals/ApprovalHistoryPage';

export const Route = createFileRoute('/spv-akademik/riwayat')({
  component: () => <ApprovalHistoryPage detailRoute="/spv-akademik/$documentId" />,
});

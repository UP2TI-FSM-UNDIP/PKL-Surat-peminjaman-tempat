import { createFileRoute } from '@tanstack/react-router';
import { ApprovalQueuePage } from '@/features/approvals/ApprovalQueuePage';

export const Route = createFileRoute('/wadek1/')({
  component: () => <ApprovalQueuePage detailRoute="/wadek1/$documentId" />,
});

import { createFileRoute } from '@tanstack/react-router';
import { ApprovalQueuePage } from '@/features/approvals/ApprovalQueuePage';

export const Route = createFileRoute('/staff-akademik/')({
  component: () => <ApprovalQueuePage detailRoute="/staff-akademik/$documentId" />,
});

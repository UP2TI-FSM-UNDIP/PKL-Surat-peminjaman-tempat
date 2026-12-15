import { createFileRoute } from '@tanstack/react-router';
import { ApprovalQueuePage } from '@/features/approvals/ApprovalQueuePage';

export const Route = createFileRoute('/spv-akademik/')({
  component: () => <ApprovalQueuePage detailRoute="/spv-akademik/$documentId" />,
});

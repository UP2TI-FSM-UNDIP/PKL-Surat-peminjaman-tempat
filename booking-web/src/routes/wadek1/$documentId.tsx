import { createFileRoute } from '@tanstack/react-router';
import { ApprovalDetailPage } from '@/features/approvals/ApprovalDetailPage';

export const Route = createFileRoute('/wadek1/$documentId')({
  component: function Wadek1Detail() {
    const { documentId } = Route.useParams();
    return <ApprovalDetailPage documentId={documentId} basePath="/wadek1" />;
  },
});

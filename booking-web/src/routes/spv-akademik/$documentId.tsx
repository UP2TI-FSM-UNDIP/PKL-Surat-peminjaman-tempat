import { createFileRoute } from '@tanstack/react-router';
import { ApprovalDetailPage } from '@/features/approvals/ApprovalDetailPage';

export const Route = createFileRoute('/spv-akademik/$documentId')({
  component: function SpvAkademikDetail() {
    const { documentId } = Route.useParams();
    return <ApprovalDetailPage documentId={documentId} basePath="/spv-akademik" />;
  },
});

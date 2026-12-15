import { createFileRoute } from '@tanstack/react-router';
import { ApprovalDetailPage } from '@/features/approvals/ApprovalDetailPage';

export const Route = createFileRoute('/staff-akademik/$documentId')({
  component: function StaffAkademikDetail() {
    const { documentId } = Route.useParams();
    return <ApprovalDetailPage documentId={documentId} basePath="/staff-akademik" />;
  },
});

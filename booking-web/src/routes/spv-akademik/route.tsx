import { createFileRoute, redirect } from '@tanstack/react-router';
import { authService } from '@/services/auth.service';
import { isPathInRole } from '@/lib/roleRoutes';
import { ApprovalLayout } from '@/features/approvals/ApprovalLayout';

export const Route = createFileRoute('/spv-akademik')({
  beforeLoad: ({ location }) => {
    if (!authService.isAuthenticated()) throw redirect({ to: '/' });
    if (authService.getRoleSlug() !== 'spv-akademik') {
      throw redirect({ to: authService.getRolePath(authService.getRoleSlug()) });
    }
    if (!isPathInRole(location.pathname, '/spv-akademik')) {
      throw redirect({ to: '/spv-akademik' });
    }
  },
  component: () => <ApprovalLayout role="spv-akademik" />,
});

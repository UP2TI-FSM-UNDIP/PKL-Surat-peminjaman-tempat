import { createFileRoute, redirect } from '@tanstack/react-router';
import { authService } from '@/services/auth.service';
import { isPathInRole } from '@/lib/roleRoutes';
import { ApprovalLayout } from '@/features/approvals/ApprovalLayout';

export const Route = createFileRoute('/wadek1')({
  beforeLoad: ({ location }) => {
    if (!authService.isAuthenticated()) throw redirect({ to: '/' });
    if (authService.getRoleSlug() !== 'wadek1') {
      throw redirect({ to: authService.getRolePath(authService.getRoleSlug()) });
    }
    if (!isPathInRole(location.pathname, '/wadek1')) {
      throw redirect({ to: '/wadek1' });
    }
  },
  component: () => <ApprovalLayout role="wadek1" />,
});

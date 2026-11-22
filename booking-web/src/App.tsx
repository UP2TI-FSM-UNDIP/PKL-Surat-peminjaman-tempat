import { RouterProvider } from '@tanstack/react-router';
import { router } from './main';
import { AuthBootstrap } from '@/components/Auth/AuthBootstrap';
import { DevLoginBootstrap } from '@/components/dev/DevLoginBootstrap';

export default function App() {
  return (
    <DevLoginBootstrap>
      <AuthBootstrap router={router}>
        <RouterProvider router={router} />
      </AuthBootstrap>
    </DevLoginBootstrap>
  );
}

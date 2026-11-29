import { lazy, Suspense } from 'react';
import { usePage } from '@inertiajs/react';

// Dialog dimuat hanya saat profil perlu dilengkapi, supaya Radix Dialog tidak
// ikut di bundle awal setiap halaman.
const ProfileCompletionDialog = lazy(() => import('./ProfileCompletionDialog'));

type PageProps = {
  auth: {
    user: {
      name: string;
      nim_nip: string | null;
      is_profile_completed: boolean;
    } | null;
  };
  app: { basePath: string };
};

export function ProfileCompletionModal() {
  const { auth, app } = usePage<Partial<PageProps>>().props;
  const user = auth?.user ?? null;

  if (!user || user.is_profile_completed || !app) {
    return null;
  }

  return (
    <Suspense fallback={null}>
      <ProfileCompletionDialog />
    </Suspense>
  );
}

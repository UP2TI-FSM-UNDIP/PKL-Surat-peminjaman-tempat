import { PropsWithChildren } from 'react';
import { ProfileCompletionModal } from '@/components/Auth/ProfileCompletionModal';
import { useFlashToast } from '@/hooks/use-flash-toast';

export default function GuestLayout({ children }: PropsWithChildren) {
  useFlashToast();

  return (
    <div className="min-h-screen bg-white font-sans text-gray-900">
      {children}
      <ProfileCompletionModal />
    </div>
  );
}

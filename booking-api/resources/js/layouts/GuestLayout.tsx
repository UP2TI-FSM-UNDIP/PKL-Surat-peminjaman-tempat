import { PropsWithChildren } from 'react';
import { ProfileCompletionModal } from '@/components/Auth/ProfileCompletionModal';

export default function GuestLayout({ children }: PropsWithChildren) {
  return (
    <div className="min-h-screen bg-white font-sans text-gray-900">
      {children}
      <ProfileCompletionModal />
    </div>
  );
}

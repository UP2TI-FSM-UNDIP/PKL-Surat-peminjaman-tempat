import { PropsWithChildren, useState } from 'react';
import { usePage } from '@inertiajs/react';
import { SidebarProvider } from '@/components/ui/sidebar';
import { ProfileCompletionModal } from '@/components/Auth/ProfileCompletionModal';
import { useFlashToast } from '@/hooks/use-flash-toast';
import type { AuthUser } from '@/types/auth';
import { SideBar, type MenuSection } from './SideBar';
import { TopBar } from './TopBar';

type Props = { auth: { user: AuthUser | null }; navigation: MenuSection[] };

export default function RoleLayout({ children }: PropsWithChildren) {
  useFlashToast();
  const { navigation } = usePage<Props>().props;
  const [open, setOpen] = useState(false);

  return (
    <SidebarProvider open={open} onOpenChange={setOpen} className="gap-0">
      <SideBar menuSections={navigation} />
      <main className="flex w-full min-w-0 flex-1 flex-col">
        <TopBar />
        <div className="mx-auto w-full max-w-7xl flex-1 space-y-6 px-4 py-6 sm:px-8 sm:py-6 md:pl-24 xl:pl-28">{children}</div>
      </main>
      <ProfileCompletionModal />
    </SidebarProvider>
  );
}

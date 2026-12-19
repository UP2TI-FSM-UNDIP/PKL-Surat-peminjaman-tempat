import { lazy, Suspense } from 'react';
import { Link, router, usePage } from '@inertiajs/react';
import { UserCog } from 'lucide-react';
import { SidebarTrigger } from '@/components/ui/sidebar/sidebar';
import { useSidebar } from '@/components/ui/sidebar/sidebarContext';
import { Button } from '@/components/ui/button/button';

// Alat dev. Dimuat hanya saat app.devLogin aktif, supaya Radix Dialog-nya tidak ikut di bundle awal.
const DevAccountSwitcher = lazy(() =>
  import('@/components/dev/DevAccountSwitcher').then((m) => ({ default: m.DevAccountSwitcher })),
);
// Dialog iframe kampus hanya untuk tamu; dimuat terpisah agar Radix Dialog tidak ikut di bundle awal.
const CampusExplorerButton = lazy(() =>
  import('@/components/common/CampusExplorer').then((m) => ({ default: m.CampusExplorerButton })),
);

type PageProps = {
  auth: { user: { id: number; name: string; role: { name: string } | null } | null };
  app: { assetBase: string; basePath: string; devLogin: boolean };
};

type TopBarProps = {
  onLoginClick?: () => void;
  actionLabel?: string;
};

export function TopBar({ onLoginClick, actionLabel = 'Login' }: TopBarProps) {
  const { auth, app } = usePage<Partial<PageProps>>().props;
  const user = auth?.user ?? null;
  const basePath = app?.basePath ?? '';

  let hasSidebar = false;
  try {
    useSidebar();
    hasSidebar = true;
  } catch {
    hasSidebar = false;
  }

  const logout = () => router.post(`${basePath}/logout`);

  const devLogin = async () => {
    const response = await fetch(`${basePath}/api/dev/login`, {
      method: 'POST',
      headers: { Accept: 'application/json' },
      credentials: 'same-origin',
    });

    if (response.ok) {
      window.location.reload();
    }
  };

  return (
    <header className='sticky top-0 z-30 flex h-14 w-full items-center justify-between border-b border-black/[0.06] bg-white/80 px-4 backdrop-blur-xl backdrop-saturate-150 sm:h-16 sm:px-6'>
      <div className='flex items-center gap-3'>
        {hasSidebar && <SidebarTrigger className='md:hidden text-foreground' />}
        <Link
          href={`${basePath}/`}
          aria-label='Beranda'
          className='-m-1 inline-flex shrink-0 items-center rounded-lg p-1 transition-transform duration-200 hover:scale-[1.03] active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40'
        >
          <img
            src={`${app?.assetBase ?? ''}logo-fsm.png`}
            alt='FSM Logo'
            className='h-7 w-auto brightness-0 opacity-85 sm:h-9'
          />
        </Link>
      </div>
      <div className='flex items-center gap-2 sm:gap-4'>
        {user ? (
          <>
            <div className='hidden text-right leading-tight sm:block'>
              <p className='text-[0.8125rem] font-semibold text-foreground'>{user.name}</p>
              <p className='text-xs text-muted-foreground'>{user.role?.name ?? 'User'}</p>
            </div>
            {app?.devLogin && (
              <Suspense fallback={null}>
                <DevAccountSwitcher currentUserId={user.id} />
              </Suspense>
            )}
            <button
              onClick={logout}
              className='inline-flex h-8 items-center gap-2 rounded-full bg-secondary px-3.5 text-[0.8125rem] font-medium text-foreground transition-colors hover:bg-[#e3e3e8] active:scale-[0.98]'
            >
              Logout
            </button>
          </>
        ) : onLoginClick ? (
          <>
            <Suspense fallback={null}>
              <CampusExplorerButton />
            </Suspense>

            {app?.devLogin && (
              <button
                type='button'
                onClick={devLogin}
                title='Masuk sebagai Admin (dev)'
                className='inline-flex h-8 items-center gap-2 rounded-full bg-secondary px-3.5 text-[0.8125rem] font-medium text-foreground transition-colors hover:bg-[#e3e3e8] active:scale-[0.98]'
              >
                <UserCog className='h-4 w-4' />
                <span className='hidden sm:inline'>Masuk sebagai Admin</span>
              </button>
            )}
            <Button
              onClick={onLoginClick}
              className='flex h-8 items-center gap-1.5 rounded-full bg-primary px-4 text-[0.8125rem] font-medium text-primary-foreground transition-colors hover:bg-[#0077ed] active:scale-[0.98]'
            >
              <span>{actionLabel}</span>
              <svg xmlns='http://www.w3.org/2000/svg' className='h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5 duration-200' fill='none' viewBox='0 0 24 24' stroke='currentColor' strokeWidth={2.5}>
                <path strokeLinecap='round' strokeLinejoin='round' d='M13 7l5 5m0 0l-5 5m5-5H6' />
              </svg>
            </Button>
          </>
        ) : null}
      </div>
    </header>
  );
}

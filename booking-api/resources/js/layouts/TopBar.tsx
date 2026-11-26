import { Link, router, usePage } from '@inertiajs/react';
import { SidebarTrigger } from '@/components/ui/sidebar/sidebar';
import { useSidebar } from '@/components/ui/sidebar/sidebarContext';

type PageProps = {
  auth: { user: { id: number; name: string; role: { name: string } | null } | null };
  app: { assetBase: string; basePath: string; devLogin: boolean };
};

type TopBarProps = { onLoginClick?: () => void };

export function TopBar({ onLoginClick }: TopBarProps) {
  const { auth, app } = usePage<Partial<PageProps>>().props;
  const user = auth?.user ?? null;

  let hasSidebar = false;
  try {
    useSidebar();
    hasSidebar = true;
  } catch {
    hasSidebar = false;
  }

  const logout = () => router.post(`${app?.basePath ?? ''}/logout`);

  const devLogin = async () => {
    const response = await fetch(`${app?.basePath ?? ''}/api/dev/login`, {
      method: 'POST',
      headers: { Accept: 'application/json' },
      credentials: 'same-origin',
    });

    if (response.ok) {
      window.location.reload();
    }
  };

  return (
    <header className="flex h-16 w-full items-center justify-between border-b border-gray-100 bg-primary px-4 py-4 sm:h-20 sm:px-6 sm:py-6">
      <div className="flex items-center gap-3">
        {hasSidebar && <SidebarTrigger className="text-white md:hidden" />}
        <Link href={`${app?.basePath ?? ''}/`} aria-label="Beranda" className="-m-1 inline-flex shrink-0 items-center rounded-lg p-1">
          <img src={`${app?.assetBase ?? ''}logo-fsm.png`} alt="FSM Logo" className="h-8 w-auto sm:h-12" />
        </Link>
      </div>
      {user ? (
        <div className="flex items-center gap-2 sm:gap-4">
          <div className="hidden text-right text-white sm:block">
            <p className="text-sm font-semibold">{user.name}</p>
            <p className="text-xs text-white/80">{user.role?.name ?? 'User'}</p>
          </div>
          <button
            onClick={logout}
            className="inline-flex items-center gap-2 rounded-lg border border-white bg-white px-3 py-1.5 text-xs font-bold text-primary shadow-sm transition-all hover:bg-gray-100 sm:px-4 sm:py-2 sm:text-sm"
          >
            Logout
          </button>
        </div>
      ) : (
        <div className="flex items-center gap-2">
          {app?.devLogin && (
            <button
              type="button"
              onClick={devLogin}
              className="rounded-lg border border-white/50 px-3 py-2 text-xs font-bold text-white transition-colors hover:bg-white/10 sm:text-sm"
            >
              Masuk sebagai Admin
            </button>
          )}
          {onLoginClick && (
            <button
              onClick={onLoginClick}
              className="rounded-lg border border-white bg-white px-6 py-2 text-sm font-bold text-primary shadow-sm transition-all hover:bg-gray-100"
            >
              Login
            </button>
          )}
        </div>
      )}
    </header>
  );
}

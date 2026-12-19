import { useState } from 'react';
import { Check, Loader2, UserCog } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { appPath, fetchJson } from '@/lib/http';

interface DevAccount {
  user_id: number;
  name: string;
  email: string;
  role: { name: string | null; slug: string | null };
  unit: { name: string | null; code: string | null; category: string | null };
}

/**
 * Alat dev: daftar akun dimuat saat dialog dibuka (endpoint dev, bukan data
 * halaman). Setelah login, `/` mengarahkan ke home role lewat RoleHome di server.
 */
export function DevAccountSwitcher({ currentUserId }: { currentUserId: number }) {
  const [open, setOpen] = useState(false);
  const [accounts, setAccounts] = useState<DevAccount[] | null>(null);
  const [switchingId, setSwitchingId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const openDialog = async () => {
    setOpen(true);
    setError(null);
    if (accounts) return;
    try {
      const session = await fetchJson<{ accounts: DevAccount[] }>('/api/dev/session');
      setAccounts(session.accounts);
    } catch {
      setError('Gagal memuat akun dev. Pastikan AUTH_DEV_LOGIN aktif.');
    }
  };

  const handleSwitch = async (account: DevAccount) => {
    if (switchingId !== null) return;
    setSwitchingId(account.user_id);
    setError(null);
    try {
      await fetchJson('/api/dev/login', { method: 'POST', body: { user_id: account.user_id } });
      window.location.assign(appPath('/'));
    } catch {
      setError('Gagal berpindah akun. Pastikan AUTH_DEV_LOGIN aktif.');
      setSwitchingId(null);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(next) => (next ? void openDialog() : setOpen(false))}>
      <button
        type='button'
        onClick={() => void openDialog()}
        title='Ganti akun (dev)'
        className='inline-flex h-8 items-center gap-2 rounded-full bg-secondary px-3.5 text-[0.8125rem] font-medium text-foreground transition-colors hover:bg-[#e3e3e8] active:scale-[0.98]'
      >
        <UserCog className='h-4 w-4' />
        <span className='hidden sm:inline'>Ganti akun</span>
      </button>

      <DialogContent className='max-w-lg'>
        <DialogHeader>
          <DialogTitle>Ganti akun (dev)</DialogTitle>
          <DialogDescription>Hanya tersedia di lingkungan lokal. Setiap perpindahan memuat ulang halaman.</DialogDescription>
        </DialogHeader>

        <div className='max-h-[60vh] divide-y overflow-y-auto rounded-lg border'>
          {accounts === null && !error && (
            <div className='flex items-center justify-center p-6'>
              <Loader2 className='h-5 w-5 animate-spin text-primary' />
            </div>
          )}
          {accounts?.map((account) => {
            const isCurrent = account.user_id === currentUserId;
            const isSwitching = switchingId === account.user_id;
            return (
              <button
                key={account.user_id}
                type='button'
                disabled={isCurrent || switchingId !== null}
                onClick={() => void handleSwitch(account)}
                className={`flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors ${isCurrent ? 'bg-muted/60' : 'hover:bg-muted/40'} disabled:cursor-not-allowed`}
              >
                <div className='min-w-0'>
                  <p className='truncate text-sm font-semibold text-foreground'>{account.name}</p>
                  <p className='truncate text-xs text-muted-foreground'>{account.email}</p>
                  <p className='truncate text-xs text-muted-foreground'>{account.unit.name}</p>
                </div>
                <div className='flex shrink-0 items-center gap-2'>
                  <Badge variant='secondary'>{account.role.name}</Badge>
                  {isCurrent && <Check className='h-4 w-4 text-primary' />}
                  {isSwitching && <Loader2 className='h-4 w-4 animate-spin text-primary' />}
                </div>
              </button>
            );
          })}
        </div>

        {error && <p className='text-sm text-destructive'>{error}</p>}
        <p className='text-xs text-muted-foreground'>Login dev dicatat di log aplikasi dan hanya menerima request dari 127.0.0.1.</p>
      </DialogContent>
    </Dialog>
  );
}

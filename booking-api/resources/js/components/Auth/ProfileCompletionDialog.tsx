import type { FormEvent } from 'react';
import { useForm, usePage } from '@inertiajs/react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

type PageProps = {
  auth: {
    user: {
      name: string;
      email: string;
      nim_nip: string | null;
      is_profile_completed: boolean;
    } | null;
  };
  app: { basePath: string };
};

/** Dimuat lazy oleh ProfileCompletionModal, hanya saat profil perlu dilengkapi. */
export default function ProfileCompletionDialog() {
  const { auth, app } = usePage<Partial<PageProps>>().props;
  const user = auth?.user ?? null;

  const { data, setData, patch, processing, errors } = useForm({
    nim_nip: user?.nim_nip ?? '',
  });

  if (!user || user.is_profile_completed || !app) {
    return null;
  }

  const submit = (event: FormEvent) => {
    event.preventDefault();
    patch(`${app.basePath}/profile`, { preserveScroll: true });
  };

  const showEmail = user.email && user.email !== user.name;

  return (
    <Dialog open>
      <DialogContent className="sm:max-w-[425px]" hideCloseButton>
        <DialogHeader>
          <DialogTitle>Lengkapi Profil Anda</DialogTitle>
          <DialogDescription>Isi NIM/NIP Anda. Nama mengikuti akun SSO.</DialogDescription>
        </DialogHeader>
        {/* Nama & email berasal dari akun SSO dan tidak dapat diubah pengguna. */}
        <div className="rounded-xl bg-[#f5f5f7] px-4 py-3">
          <p className="text-base font-semibold leading-tight text-foreground">{user.name || user.email}</p>
          {showEmail && <p className="mt-1 text-[0.8125rem] text-muted-foreground">{user.email}</p>}
        </div>
        <form onSubmit={submit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="profile-nim">NIM/NIP</Label>
            <Input
              id="profile-nim"
              value={data.nim_nip}
              onChange={(event) => setData('nim_nip', event.target.value)}
              required
              autoFocus
            />
            {errors.nim_nip && <p className="text-xs text-destructive">{errors.nim_nip}</p>}
          </div>
          <Button type="submit" disabled={processing} className="w-full">
            {processing ? 'Menyimpan…' : 'Simpan'}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

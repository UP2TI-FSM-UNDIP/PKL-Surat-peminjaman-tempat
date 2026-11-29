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
    name: user?.name ?? '',
    nim_nip: user?.nim_nip ?? '',
  });

  if (!user || user.is_profile_completed || !app) {
    return null;
  }

  const submit = (event: FormEvent) => {
    event.preventDefault();
    patch(`${app.basePath}/profile`, { preserveScroll: true });
  };

  return (
    <Dialog open>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle>Lengkapi Profil Anda</DialogTitle>
          <DialogDescription>Isi nama lengkap dan NIM/NIP. Unit ditetapkan oleh admin.</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4 pt-4">
          <div className="space-y-2">
            <Label htmlFor="profile-name">Nama lengkap</Label>
            <Input
              id="profile-name"
              value={data.name}
              onChange={(event) => setData('name', event.target.value)}
              required
            />
            {errors.name && <p className="text-xs text-destructive">{errors.name}</p>}
          </div>
          <div className="space-y-2">
            <Label htmlFor="profile-nim">NIM/NIP</Label>
            <Input
              id="profile-nim"
              value={data.nim_nip}
              onChange={(event) => setData('nim_nip', event.target.value)}
              required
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

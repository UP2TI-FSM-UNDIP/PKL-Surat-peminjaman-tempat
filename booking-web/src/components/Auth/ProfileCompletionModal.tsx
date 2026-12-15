import { authStorage } from '@/lib/authStorage';
import { useEffect, useState, type FormEvent } from 'react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button/button';
import { Input } from '@/components/ui/input';
import { authService, AUTH_CHANGED_EVENT } from '@/services/auth.service';
import { toast } from 'sonner';
import { getErrorMessage } from '@/lib/errors';

interface Identity {
  name: string;
  email: string;
}

// Nama & email berasal dari akun SSO dan tidak dapat diubah pengguna.
function storedIdentity(): Identity {
  return {
    name: authStorage.getItem('userName') ?? '',
    email: authStorage.getItem('userEmail') ?? '',
  };
}

export function ProfileCompletionModal() {
  const [isOpen, setIsOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [identity, setIdentity] = useState<Identity>(storedIdentity);
  const [nimNip, setNimNip] = useState(authStorage.getItem('userNim') ?? '');

  useEffect(() => {
    const check = () => {
      const token = authStorage.getItem('token');
      const open = !!token && authStorage.getItem('isProfileCompleted') === 'false';
      setIsOpen(open);
      // Modal dipasang sebelum login SSO selesai, jadi baca ulang identitas setiap kali sesi berubah.
      setIdentity(storedIdentity());
      if (open) {
        setNimNip((prev) => prev || (authStorage.getItem('userNim') ?? ''));
      }
    };
    check();
    window.addEventListener('storage', check);
    window.addEventListener(AUTH_CHANGED_EVENT, check);
    return () => {
      window.removeEventListener('storage', check);
      window.removeEventListener(AUTH_CHANGED_EVENT, check);
    };
  }, []);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setIsLoading(true);
    try {
      const user = await authService.updateProfile({ nim_nip: nimNip.trim() });
      authService.saveUser({ ...user, is_profile_completed: true });
      setIsOpen(false);
      toast.success('Profil berhasil dilengkapi!');
      authService.redirectByRole(user.role?.slug);
    } catch (error) {
      toast.error(getErrorMessage(error, 'Gagal menyimpan profil. Silakan coba lagi.'));
    } finally {
      setIsLoading(false);
    }
  };

  const showEmail = identity.email && identity.email !== identity.name;

  return (
    <Dialog open={isOpen}>
      <DialogContent className="sm:max-w-[425px]" hideCloseButton>
        <DialogHeader>
          <DialogTitle>Lengkapi Profil Anda</DialogTitle>
          <DialogDescription>Isi NIM/NIP Anda. Nama mengikuti akun SSO.</DialogDescription>
        </DialogHeader>
        <div className="rounded-xl bg-[#f5f5f7] px-4 py-3">
          <p className="text-base font-semibold leading-tight text-foreground">{identity.name || identity.email}</p>
          {showEmail && <p className="mt-1 text-[0.8125rem] text-muted-foreground">{identity.email}</p>}
        </div>
        <form onSubmit={submit} className="space-y-4">
          <Input value={nimNip} onChange={(event) => setNimNip(event.target.value)} placeholder="NIM/NIP" required autoFocus />
          <Button type="submit" disabled={isLoading} className="w-full">
            {isLoading ? 'Menyimpan…' : 'Simpan'}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

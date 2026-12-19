import { useState } from 'react';
import { router } from '@inertiajs/react';
import { Check, RotateCcw, X } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { appPath } from '@/lib/http';

type Action = 'approve' | 'reject' | 'revise';

/**
 * Setujui / revisi / tolak. Server mengarahkan kembali ke antrean dengan
 * flash sukses; kegagalan workflow datang sebagai flash error.
 */
export function ApprovalActions({ basePath, documentId }: { basePath: string; documentId: string }) {
  const [action, setAction] = useState<Action | null>(null);
  const [note, setNote] = useState('');
  const [pending, setPending] = useState(false);

  const submit = (current: Action) =>
    router.post(
      appPath(`${basePath}/${documentId}/${current}`),
      { note: current === 'approve' ? note.trim() || null : note },
      {
        preserveScroll: true,
        onStart: () => setPending(true),
        onFinish: () => setPending(false),
        onSuccess: () => {
          setAction(null);
          setNote('');
        },
        onError: (errors) => toast.error(Object.values(errors)[0] || 'Gagal menyimpan keputusan.'),
      },
    );

  const invalid = action === 'reject' ? note.trim().length < 10 : action === 'revise' ? note.trim().length === 0 : false;

  return (
    <>
      <div className="grid gap-2">
        <Button size="lg" className="w-full" onClick={() => setAction('approve')}>
          <Check className="size-4" /> Setujui
        </Button>
        <div className="grid grid-cols-2 gap-2">
          <Button variant="secondary" onClick={() => setAction('revise')}>
            <RotateCcw className="size-4" /> Revisi
          </Button>
          <Button variant="secondary" className="text-destructive hover:bg-[#fdeeee]" onClick={() => setAction('reject')}>
            <X className="size-4" /> Tolak
          </Button>
        </div>
      </div>
      <Dialog open={action !== null} onOpenChange={(open) => { if (!open) setAction(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{action === 'approve' ? 'Setujui pengajuan' : action === 'revise' ? 'Kembalikan untuk revisi' : 'Tolak pengajuan'}</DialogTitle>
            <DialogDescription>
              {action === 'approve' ? 'Catatan opsional.' : action === 'revise' ? 'Catatan wajib.' : 'Catatan minimal 10 karakter.'}
            </DialogDescription>
          </DialogHeader>
          <Textarea aria-label="Catatan" placeholder="Tulis catatan…" className="rounded-xl" value={note} onChange={(event) => setNote(event.target.value)} rows={4} />
          <DialogFooter>
            <Button variant="secondary" onClick={() => setAction(null)}>Batal</Button>
            <Button
              variant={action === 'reject' ? 'destructive' : 'default'}
              disabled={invalid || pending}
              onClick={() => action && submit(action)}
            >
              {action === 'approve' ? 'Ya, setujui' : action === 'revise' ? 'Kirim revisi' : 'Ya, tolak'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

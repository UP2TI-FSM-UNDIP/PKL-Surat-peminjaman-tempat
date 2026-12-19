import { useEffect, useRef } from 'react';
import { usePage } from '@inertiajs/react';
import { toast } from 'sonner';

type Flash = { success?: string | null; error?: string | null; id?: string | null };

/** Tampilkan flash message sekali per respons server (flash.id), memakai sonner. */
export function useFlashToast() {
  const { flash } = usePage<{ flash: Flash }>().props;
  const last = useRef<string | null>(null);

  useEffect(() => {
    const id = flash?.id;
    if (!id || id === last.current) return;
    last.current = id;
    if (flash?.success) toast.success(flash.success);
    if (flash?.error) toast.error(flash.error);
  }, [flash?.id, flash?.success, flash?.error]);
}

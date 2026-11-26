import { useEffect, useRef } from 'react';
import { usePage } from '@inertiajs/react';
import { toast } from 'sonner';

type Flash = { success?: string | null; error?: string | null };

/** Tampilkan flash message sekali per perubahan, memakai sonner. */
export function useFlashToast() {
  const { flash } = usePage<{ flash: Flash }>().props;
  const last = useRef<string | null>(null);

  useEffect(() => {
    const key = `${flash?.success ?? ''}|${flash?.error ?? ''}`;
    if (key === '|' || key === last.current) return;
    last.current = key;
    if (flash?.success) toast.success(flash.success);
    if (flash?.error) toast.error(flash.error);
  }, [flash?.success, flash?.error]);
}

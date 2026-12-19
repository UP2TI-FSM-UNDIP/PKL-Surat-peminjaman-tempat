import { useState } from 'react';
import { router } from '@inertiajs/react';
import { appPath } from '@/lib/http';

type Method = 'post' | 'put' | 'delete';

/**
 * Kirim aksi tulis dialog CRUD lewat Inertia. Error validasi pertama
 * ditampilkan di dialog (`formError`); state halaman dipertahankan.
 */
export function useFormSubmit() {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState('');

  const submit = (method: Method, path: string, data: Record<string, unknown>, onSuccess: () => void, fallback: string) => {
    setFormError('');
    router.visit(appPath(path), {
      method,
      data: data as Record<string, never>,
      preserveState: true,
      preserveScroll: true,
      onStart: () => setIsSubmitting(true),
      onFinish: () => setIsSubmitting(false),
      onSuccess,
      onError: (errors) => setFormError(Object.values(errors)[0] ?? fallback),
    });
  };

  return { isSubmitting, formError, setFormError, submit };
}

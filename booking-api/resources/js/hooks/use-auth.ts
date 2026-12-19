import { usePage } from '@inertiajs/react';
import type { AuthUser } from '@/types/auth';

/** User login dari shared prop Inertia (`auth.user`). */
export function useAuthUser(): AuthUser | null {
  return usePage<{ auth?: { user: AuthUser | null } }>().props.auth?.user ?? null;
}

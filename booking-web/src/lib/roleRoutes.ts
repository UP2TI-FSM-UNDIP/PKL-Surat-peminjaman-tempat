import type { RoleSlug } from '@/types/auth';

export const ROLE_HOME: Record<RoleSlug, string> = {
  admin: '/admin/',
  // Approver mendarat di kalender (beranda) yang menampilkan ringkasan antrean.
  'staff-akademik': '/peminjam/',
  'spv-akademik': '/peminjam/',
  wadek1: '/peminjam/',
  'spv-sumberdaya': '/peminjam/',
  peminjam: '/peminjam/',
  dosen: '/peminjam/',
};

const LEGACY_ROLE_NAMES: Record<string, RoleSlug> = {
  Admin: 'admin',
  'Staff Akademik': 'staff-akademik',
  'Supervisor Akademik': 'spv-akademik',
  'Wakil Dekan 1': 'wadek1',
  'Supervisor Sumberdaya': 'spv-sumberdaya',
  Mahasiswa: 'peminjam',
  Peminjam: 'peminjam',
  Dosen: 'dosen',
};

/** Basis menu persetujuan tiap role approver. */
export const APPROVAL_BASE: Partial<Record<RoleSlug, '/spv-sumberdaya' | '/staff-akademik' | '/spv-akademik' | '/wadek1'>> = {
  'spv-sumberdaya': '/spv-sumberdaya',
  'staff-akademik': '/staff-akademik',
  'spv-akademik': '/spv-akademik',
  wadek1: '/wadek1',
};

export function getRolePath(value: string | null | undefined): string {
  if (!value) return '/menunggu-role';
  if (Object.hasOwn(ROLE_HOME, value)) return ROLE_HOME[value as RoleSlug];
  const legacy = Object.hasOwn(LEGACY_ROLE_NAMES, value) ? LEGACY_ROLE_NAMES[value] : undefined;
  return legacy ? ROLE_HOME[legacy] : '/peminjam/';
}

export function isPathInRole(pathname: string, basePath: string): boolean {
  const base = basePath.replace(/\/$/, '');
  return pathname === base || pathname.startsWith(`${base}/`);
}

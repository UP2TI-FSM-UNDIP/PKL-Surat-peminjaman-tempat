// Tipe halaman admin (dipindah dari booking-web/src/services/{user,unit,role,workflow,room}.service.ts).

export const UNIT_CATEGORIES = [
  { value: 'FAKULTAS', label: 'Fakultas' },
  { value: 'DEPARTEMEN', label: 'Departemen' },
  { value: 'HMD', label: 'Himpunan Mahasiswa (HMD)' },
  { value: 'BEM', label: 'BEM' },
  { value: 'SENAT', label: 'Senat Mahasiswa' },
  { value: 'UKM', label: 'UKM' },
] as const;

export type UnitCategory = (typeof UNIT_CATEGORIES)[number]['value'];

export interface Unit {
  id: number;
  name: string;
  code: string;
  description?: string | null;
  category: UnitCategory;
  parent_id?: number | null;
  parent?: Unit | null;
  children?: Unit[];
  created_at: string;
  updated_at: string;
}

export interface Role {
  id: number;
  name: string;
  slug: string;
}

export interface User {
  id: number;
  name: string;
  email: string;
  role_id: number;
  unit_id: number;
  status?: string;
  created_at: string;
  updated_at: string;
  role?: { id: number; name: string; slug: string } | null;
  unit?: { id: number; name: string; code: string; category: string } | null;
}

export type ScopeType = 'SELF' | 'PARENT' | 'FACULTY_LEADER' | 'SPECIFIC_CATEGORY';

export interface WorkflowStep {
  id?: number;
  workflow_id?: number;
  step_order: number;
  step_name: string;
  target_role_slug: string;
  scope_type: ScopeType;
  target_category_lookup?: string | null;
}

export interface Workflow {
  id: number;
  name: string;
  description?: string | null;
  applies_to_category: string;
  steps?: WorkflowStep[];
  created_at: string;
  updated_at: string;
}

/** Baris `RoomBookingService::listBookings` untuk tabel peminjaman admin. */
export interface AdminBooking {
  id: number;
  document_id: number;
  room_id: number;
  booking_date: string;
  start_time: string;
  end_time: string;
  purpose: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED' | 'COMPLETED';
  document?: { id: number; title: string; status: string } | null;
  room?: { id: number; name: string; code: string } | null;
  booked_by_user?: { id: number; name: string; email: string; unit_code?: string | null; unit_name?: string | null } | null;
}

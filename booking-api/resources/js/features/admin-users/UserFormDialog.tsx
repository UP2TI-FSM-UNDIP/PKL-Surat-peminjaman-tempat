import type { FormEvent } from 'react';
import { Field, FormDialog, FormSection } from '@/components/common/FormDialog';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import type { Role, Unit } from '@/types/admin';

export interface UserFormData {
  name: string;
  email: string;
  password: string;
  role_id: number;
  unit_id: number;
}

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  isEdit: boolean;
  description?: string;
  formData: UserFormData;
  setFormData: (data: UserFormData) => void;
  roles: Role[];
  units: Pick<Unit, 'id' | 'name' | 'code'>[];
  onSubmit: (event: FormEvent) => void;
  isSubmitting: boolean;
  error: string;
}

export function UserFormDialog({ open, onOpenChange, isEdit, description, formData, setFormData, roles, units, onSubmit, isSubmitting, error }: Props) {
  const prefix = isEdit ? 'edit-' : '';
  const set = (patch: Partial<UserFormData>) => setFormData({ ...formData, ...patch });

  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      title={isEdit ? 'Edit pengguna' : 'Tambah pengguna'}
      description={isEdit ? description : 'Lengkapi data akun pengguna baru.'}
      size="md"
      onSubmit={onSubmit}
      submitLabel={isEdit ? 'Simpan' : 'Tambah'}
      isSubmitting={isSubmitting}
      error={error}
    >
      <FormSection title="Akun">
        <Field label="Nama" htmlFor={`${prefix}name`} required wide>
          <Input id={`${prefix}name`} value={formData.name} onChange={(e) => set({ name: e.target.value })} placeholder="Nama lengkap" required />
        </Field>
        <Field label="Email" htmlFor={`${prefix}email`} required>
          <Input id={`${prefix}email`} type="email" value={formData.email} onChange={(e) => set({ email: e.target.value })} placeholder="email@example.com" required />
        </Field>
        <Field label="Password" htmlFor={`${prefix}password`} required={!isEdit} hint={isEdit ? 'Kosongkan bila tidak diubah.' : 'Minimal 8 karakter.'}>
          <Input
            id={`${prefix}password`}
            type="password"
            autoComplete="new-password"
            value={formData.password}
            onChange={(e) => set({ password: e.target.value })}
            placeholder="••••••••"
            required={!isEdit}
          />
        </Field>
      </FormSection>
      <FormSection title="Peran & unit">
        <Field label="Role" htmlFor={`${prefix}role_id`} required>
          <Select value={formData.role_id.toString()} onValueChange={(value) => set({ role_id: Number(value) })}>
            <SelectTrigger id={`${prefix}role_id`} className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {roles.map((role) => (
                <SelectItem key={role.id} value={role.id.toString()}>{role.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
        <Field label="Unit" htmlFor={`${prefix}unit_id`} required>
          <Select value={formData.unit_id.toString()} onValueChange={(value) => set({ unit_id: Number(value) })}>
            <SelectTrigger id={`${prefix}unit_id`} className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {units.map((unit) => (
                <SelectItem key={unit.id} value={unit.id.toString()}>{unit.name} ({unit.code})</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
      </FormSection>
    </FormDialog>
  );
}

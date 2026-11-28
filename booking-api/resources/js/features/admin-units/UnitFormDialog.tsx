import type { FormEvent } from 'react';
import { Field, FormDialog, FormSection } from '@/components/common/FormDialog';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { UNIT_CATEGORIES, type Unit, type UnitCategory } from '@/types/admin';

export interface UnitFormData {
  name: string;
  code: string;
  description: string;
  category: UnitCategory;
  parent_id: number | undefined;
}

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editing: Unit | null;
  isEdit: boolean;
  units: Unit[];
  formData: UnitFormData;
  setFormData: (data: UnitFormData) => void;
  onSubmit: (event: FormEvent) => void;
  isSubmitting: boolean;
  error: string;
}

export function UnitFormDialog({ open, onOpenChange, editing, isEdit, units, formData, setFormData, onSubmit, isSubmitting, error }: Props) {
  const prefix = isEdit ? 'edit-' : '';
  const set = (patch: Partial<UnitFormData>) => setFormData({ ...formData, ...patch });

  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      title={isEdit ? 'Edit unit' : 'Tambah unit'}
      description={isEdit ? (editing ? `${editing.code} · ${editing.name}` : undefined) : 'Lengkapi data unit baru.'}
      size="md"
      onSubmit={onSubmit}
      submitLabel={isEdit ? 'Simpan' : 'Tambah'}
      isSubmitting={isSubmitting}
      error={error}
    >
      <FormSection>
        <Field label="Nama unit" htmlFor={`${prefix}name`} required wide>
          <Input id={`${prefix}name`} value={formData.name} onChange={(e) => set({ name: e.target.value })} placeholder="Contoh: Program Studi Informatika" required />
        </Field>
        <Field label="Kode unit" htmlFor={`${prefix}code`} required>
          <Input id={`${prefix}code`} value={formData.code} onChange={(e) => set({ code: e.target.value })} placeholder="Contoh: PRODI-IF" required />
        </Field>
        <Field label="Kategori" htmlFor={`${prefix}category`} required>
          <Select value={formData.category} onValueChange={(value) => set({ category: value as UnitCategory })}>
            <SelectTrigger id={`${prefix}category`} className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {UNIT_CATEGORIES.map((c) => (
                <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
        <Field label="Unit induk" htmlFor={`${prefix}parent_id`} wide>
          <Select value={formData.parent_id?.toString() || 'none'} onValueChange={(value) => set({ parent_id: value === 'none' ? undefined : Number(value) })}>
            <SelectTrigger id={`${prefix}parent_id`} className="w-full">
              <SelectValue placeholder="Pilih unit induk" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="none">Tidak ada</SelectItem>
              {units
                .filter((unit) => !isEdit || unit.id !== editing?.id)
                .map((unit) => (
                  <SelectItem key={unit.id} value={unit.id.toString()}>{unit.name} ({unit.code})</SelectItem>
                ))}
            </SelectContent>
          </Select>
        </Field>
        <Field label="Deskripsi" htmlFor={`${prefix}description`} wide>
          <Input id={`${prefix}description`} value={formData.description} onChange={(e) => set({ description: e.target.value })} placeholder="Deskripsi singkat (opsional)" />
        </Field>
      </FormSection>
    </FormDialog>
  );
}

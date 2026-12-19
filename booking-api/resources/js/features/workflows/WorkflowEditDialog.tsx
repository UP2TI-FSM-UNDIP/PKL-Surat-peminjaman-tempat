import { Field, FormDialog, FormSection, textareaClass } from '@/components/common/FormDialog';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { categories } from '@/constants/workflow';

export interface WorkflowFormData {
  name: string;
  description: string;
  applies_to_category: string;
}

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  workflowName?: string;
  formData: WorkflowFormData;
  setFormData: (data: WorkflowFormData) => void;
  onSubmit: () => void;
}

export function WorkflowEditDialog({ open, onOpenChange, workflowName, formData, setFormData, onSubmit }: Props) {
  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Edit alur"
      description={workflowName}
      size="md"
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit();
      }}
      submitLabel="Simpan"
    >
      <FormSection>
        <Field label="Nama alur" htmlFor="edit_name" required>
          <Input id="edit_name" value={formData.name} onChange={(e) => setFormData({ ...formData, name: e.target.value })} required />
        </Field>
        <Field label="Berlaku untuk kategori" htmlFor="edit_category">
          <Select value={formData.applies_to_category} onValueChange={(value) => setFormData({ ...formData, applies_to_category: value })}>
            <SelectTrigger id="edit_category" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {categories.map((cat) => (
                <SelectItem key={cat.value} value={cat.value}>{cat.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
        <Field label="Deskripsi" htmlFor="edit_description" wide>
          <textarea
            id="edit_description"
            rows={2}
            value={formData.description}
            onChange={(e) => setFormData({ ...formData, description: e.target.value })}
            className={textareaClass}
          />
        </Field>
      </FormSection>
    </FormDialog>
  );
}

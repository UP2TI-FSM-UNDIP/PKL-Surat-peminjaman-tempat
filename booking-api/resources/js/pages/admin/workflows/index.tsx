import { useState } from 'react';
import { router } from '@inertiajs/react';
import { Search } from 'lucide-react';
import { toast } from 'sonner';
import RoleLayout from '@/layouts/RoleLayout';
import { Input } from '@/components/ui/input';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { appPath } from '@/lib/http';
import { categories, scopeTypes } from '@/constants/workflow';
import { WorkflowDetailDialog } from '@/features/workflows/WorkflowDetailDialog';
import { WorkflowTable } from '@/features/workflows/WorkflowTable';
import { WorkflowStepDialog, type StepFormData } from '@/features/workflows/WorkflowStepDialog';
import { WorkflowStepDeleteDialog } from '@/features/workflows/WorkflowStepDeleteDialog';
import { WorkflowEditDialog, type WorkflowFormData } from '@/features/workflows/WorkflowEditDialog';
import type { Role, Workflow, WorkflowStep } from '@/types/admin';

type Dialog = 'edit' | 'detail' | 'addStep' | 'editStep' | 'deleteStep' | null;

const getScopeTypeLabel = (value: string) => scopeTypes.find((t) => t.value === value)?.label || value;
const getCategoryLabel = (value: string) => categories.find((c) => c.value === value)?.label || value;

export default function WorkflowsPage({ workflows, roles }: { workflows: Workflow[]; roles: Role[] }) {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [expanded, setExpanded] = useState<Set<number>>(new Set());
  const [dialog, setDialog] = useState<Dialog>(null);
  const [selectedWorkflow, setSelectedWorkflow] = useState<Workflow | null>(null);
  const [selectedStep, setSelectedStep] = useState<WorkflowStep | null>(null);
  const [formData, setFormData] = useState<WorkflowFormData>({ name: '', description: '', applies_to_category: 'HMD' });
  const [stepFormData, setStepFormData] = useState<StepFormData>({
    step_order: 1,
    step_name: '',
    target_role_slug: '',
    scope_type: 'SELF',
    target_category_lookup: '',
  });

  const query = searchQuery.trim().toLowerCase();
  const filtered = workflows.filter(
    (workflow) =>
      (!selectedCategory || workflow.applies_to_category === selectedCategory) &&
      (!query ||
        workflow.name.toLowerCase().includes(query) ||
        workflow.applies_to_category.toLowerCase().includes(query) ||
        (workflow.description && workflow.description.toLowerCase().includes(query))),
  );

  const close = () => setDialog(null);
  const onOpenChange = (open: boolean) => !open && close();

  // Error server (validasi/aturan) tampil sebagai toast, pengganti alert() SPA.
  const send = (method: 'put' | 'post' | 'delete', path: string, data: Record<string, unknown>, fallback: string) =>
    router.visit(appPath(path), {
      method,
      data: data as Record<string, never>,
      preserveState: true,
      preserveScroll: true,
      // Aturan server (mis. hanya workflow UMUM) kembali sebagai flash error; dialog tetap terbuka seperti SPA.
      onSuccess: (page) => {
        if (!(page.props.flash as { error?: string | null } | undefined)?.error) close();
      },
      onError: (errors) => toast.error(Object.values(errors)[0] ?? fallback),
    });

  const stepPayload = () => ({
    ...stepFormData,
    target_category_lookup: stepFormData.scope_type === 'SPECIFIC_CATEGORY' ? stepFormData.target_category_lookup : undefined,
  });

  const submitEditWorkflow = () => {
    if (!selectedWorkflow || !formData.name) return;
    send('put', `/admin/workflows/${selectedWorkflow.id}`, { ...formData, description: formData.description || undefined }, 'Gagal mengupdate workflow');
  };

  const submitAddStep = () => {
    if (!selectedWorkflow || !stepFormData.step_name || !stepFormData.target_role_slug) {
      toast.error('Harap isi semua field yang diperlukan');
      return;
    }
    send('post', `/admin/workflows/${selectedWorkflow.id}/steps`, stepPayload(), 'Gagal menambah step');
  };

  const submitEditStep = () => {
    if (!selectedWorkflow || !selectedStep) return;
    send('put', `/admin/workflows/${selectedWorkflow.id}/steps/${selectedStep.id}`, stepPayload(), 'Gagal mengupdate step');
  };

  const confirmDeleteStep = () => {
    if (!selectedWorkflow || !selectedStep) return;
    send('delete', `/admin/workflows/${selectedWorkflow.id}/steps/${selectedStep.id}`, {}, 'Gagal menghapus step');
  };

  const openStep = (next: Dialog, workflow: Workflow, step: WorkflowStep | null) => {
    setSelectedWorkflow(workflow);
    setSelectedStep(step);
    setStepFormData(
      step
        ? {
            step_order: step.step_order,
            step_name: step.step_name,
            target_role_slug: step.target_role_slug,
            scope_type: step.scope_type,
            target_category_lookup: step.target_category_lookup || '',
          }
        : { step_order: (workflow.steps?.length || 0) + 1, step_name: '', target_role_slug: '', scope_type: 'SELF', target_category_lookup: '' },
    );
    setDialog(next);
  };

  return (
    <RoleLayout>
      <div className="container mx-auto max-w-7xl px-2 py-2 sm:px-4 sm:py-4">
        <div className="mb-4 sm:mb-6">
          <h1 className="text-xl font-semibold tracking-tight text-foreground sm:text-[28px]">Manajemen Alur</h1>
          <p className="mt-0.5 text-[13px] text-muted-foreground">Kelola workflow approval untuk berbagai kategori unit</p>
        </div>

        <div className="mb-4 flex items-center gap-2 sm:mb-6">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
            <Input
              type="text"
              placeholder="Cari workflow..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="h-11 w-full border-gray-200 bg-white pl-10 text-sm shadow-sm focus:ring-ring"
            />
          </div>
        </div>

        <div className="mb-4">
          <SegmentedControl
            ariaLabel="Filter kategori workflow"
            value={selectedCategory ?? 'all'}
            onChange={(value) => setSelectedCategory(value === 'all' ? null : value)}
            options={[{ value: 'all', label: 'Semua' }, ...categories.map((cat) => ({ value: cat.value, label: cat.label }))]}
          />
        </div>

        <WorkflowTable
          workflows={filtered}
          expandedWorkflows={expanded}
          onToggleExpand={(id) =>
            setExpanded((current) => {
              const next = new Set(current);
              if (next.has(id)) next.delete(id);
              else next.add(id);
              return next;
            })
          }
          onView={(workflow) => {
            setSelectedWorkflow(workflow);
            setDialog('detail');
          }}
          onManageSteps={(workflow) => openStep('addStep', workflow, null)}
          onEdit={(workflow) => {
            setSelectedWorkflow(workflow);
            setFormData({ name: workflow.name, description: workflow.description || '', applies_to_category: workflow.applies_to_category });
            setDialog('edit');
          }}
          onEditStep={(workflow, step) => openStep('editStep', workflow, step)}
          onDeleteStep={(workflow, step) => openStep('deleteStep', workflow, step)}
          getScopeTypeLabel={getScopeTypeLabel}
          getCategoryLabel={getCategoryLabel}
        />

        <WorkflowEditDialog
          open={dialog === 'edit'}
          onOpenChange={onOpenChange}
          workflowName={selectedWorkflow?.name}
          formData={formData}
          setFormData={setFormData}
          onSubmit={submitEditWorkflow}
        />

        <WorkflowDetailDialog
          open={dialog === 'detail'}
          onOpenChange={onOpenChange}
          selectedWorkflow={selectedWorkflow}
          getScopeTypeLabel={getScopeTypeLabel}
          getCategoryLabel={getCategoryLabel}
        />

        <WorkflowStepDialog
          open={dialog === 'addStep' || dialog === 'editStep'}
          onOpenChange={onOpenChange}
          title={dialog === 'editStep' ? 'Edit Step' : 'Tambah Step ke Workflow'}
          description={dialog === 'editStep' ? 'Update informasi step workflow' : `Tambahkan langkah baru ke workflow "${selectedWorkflow?.name || ''}"`}
          stepFormData={stepFormData}
          setStepFormData={setStepFormData}
          roles={roles}
          categories={categories}
          scopeTypes={scopeTypes}
          onSubmit={dialog === 'editStep' ? submitEditStep : submitAddStep}
          submitLabel={dialog === 'editStep' ? 'Simpan Perubahan' : 'Tambah Step'}
        />

        <WorkflowStepDeleteDialog
          open={dialog === 'deleteStep'}
          onOpenChange={onOpenChange}
          stepName={selectedStep?.step_name || ''}
          onConfirm={confirmDeleteStep}
        />
      </div>
    </RoleLayout>
  );
}

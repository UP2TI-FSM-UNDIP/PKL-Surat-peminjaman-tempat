<?php

namespace App\Http\Controllers\Web\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Workflow\AddWorkflowStepRequest;
use App\Http\Requests\Workflow\UpdateWorkflowRequest;
use App\Http\Requests\Workflow\UpdateWorkflowStepRequest;
use App\Models\Role;
use App\Models\Workflow;
use App\Services\WorkflowService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class WorkflowController extends Controller
{
    public function __construct(private WorkflowService $workflows)
    {
    }

    public function index(Request $request): Response
    {
        return Inertia::render('admin/workflows/index', [
            'workflows' => fn () => $this->workflows->listWorkflows($request->user()),
            'roles' => fn () => Role::query()->get(['id', 'name', 'slug']),
        ]);
    }

    public function update(UpdateWorkflowRequest $request, int $id): RedirectResponse
    {
        $workflow = Workflow::findOrFail($id);

        // Sama dengan API: hanya workflow UMUM yang boleh diubah.
        if ($workflow->applies_to_category !== 'UMUM') {
            return back()->with('error', 'Hanya workflow UMUM yang dapat diubah.');
        }

        $this->workflows->updateWorkflow($workflow, $request->validated());

        return back();
    }

    public function addStep(AddWorkflowStepRequest $request, int $id): RedirectResponse
    {
        $this->workflows->addStep(Workflow::findOrFail($id), $request->validated());

        return back();
    }

    public function updateStep(UpdateWorkflowStepRequest $request, int $id, int $stepId): RedirectResponse
    {
        $this->workflows->updateStep(Workflow::findOrFail($id), $stepId, $request->validated());

        return back();
    }

    public function deleteStep(int $id, int $stepId): RedirectResponse
    {
        $this->workflows->deleteStep(Workflow::findOrFail($id), $stepId);

        return back();
    }
}

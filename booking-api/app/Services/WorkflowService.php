<?php

namespace App\Services;

use App\Models\User;
use App\Models\Workflow;

class WorkflowService
{
    public function listWorkflows(User $user)
    {
        $userUnitCategory = $user->unit?->category;

        if ($userUnitCategory === 'FAKULTAS' || $user->role?->slug === 'admin') {
            return Workflow::with('steps')->get();
        }

        return Workflow::with('steps')
            ->forCategory($userUnitCategory)
            ->get();
    }

    public function updateWorkflow(Workflow $workflow, array $data): Workflow
    {
        $workflow->update($data);

        return $workflow;
    }

    public function addStep(Workflow $workflow, array $data)
    {
        return $workflow->steps()->create($data);
    }

    public function updateStep(Workflow $workflow, int $stepId, array $data)
    {
        $step = $workflow->steps()->findOrFail($stepId);
        $step->update($data);

        return $step;
    }

    public function deleteStep(Workflow $workflow, int $stepId): void
    {
        $step = $workflow->steps()->findOrFail($stepId);
        $step->delete();
    }
}

import { Pencil, Trash2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button/button';
import { Card, CardContent } from '@/components/ui/card';
import type { WorkflowStep } from '@/types/admin';

interface WorkflowStepsProps {
  steps: WorkflowStep[];
  getScopeTypeLabel: (scopeType: string) => string;
  getCategoryLabel: (category: string) => string;
  onEditStep?: (step: WorkflowStep) => void;
  onDeleteStep?: (step: WorkflowStep) => void;
}

export function WorkflowSteps({
  steps,
  getScopeTypeLabel,
  getCategoryLabel,
  onEditStep,
  onDeleteStep,
}: WorkflowStepsProps) {
  return (
    <div>
      <h4 className='font-semibold mb-2 sm:mb-3 text-sm sm:text-base'>
        Workflow Steps:
      </h4>
      {steps && steps.length > 0 ? (
        <div className='space-y-2'>
          {steps.map((step) => (
            <Card key={step.id}>
              <CardContent className='p-2 sm:p-4'>
                <div className='flex items-start justify-between gap-2'>
                  <div className='flex-1 min-w-0'>
                    <div className='flex items-center gap-2 mb-1 sm:mb-2 flex-wrap'>
                      <Badge variant='outline' className='text-xs'>
                        Step {step.step_order}
                      </Badge>
                      <span className='font-medium text-sm sm:text-base'>
                        {step.step_name}
                      </span>
                    </div>
                    <div className='text-xs sm:text-sm text-gray-600 space-y-0.5 sm:space-y-1'>
                      <div className='break-words'>
                        <span className='font-medium'>Role:</span>{' '}
                        {step.target_role_slug}
                      </div>
                      <div>
                        <span className='font-medium'>Scope:</span>{' '}
                        {getScopeTypeLabel(step.scope_type)}
                      </div>
                      {step.target_category_lookup && (
                        <div>
                          <span className='font-medium'>Target Category:</span>{' '}
                          {getCategoryLabel(step.target_category_lookup)}
                        </div>
                      )}
                    </div>
                  </div>
                  {(onEditStep || onDeleteStep) && (
                    <div className='flex gap-1 flex-shrink-0'>
                      {onEditStep && (
                        <Button
                          variant='ghost'
                          size='sm'
                          onClick={() => onEditStep(step)}
                          className='h-7 w-7 p-0'
                        >
                          <Pencil className='h-3 w-3' />
                        </Button>
                      )}
                      {onDeleteStep && (
                        <Button
                          variant='ghost'
                          size='sm'
                          onClick={() => onDeleteStep(step)}
                          className='h-7 w-7 p-0'
                        >
                          <Trash2 className='h-3 w-3 text-red-500' />
                        </Button>
                      )}
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <p className='text-gray-500 text-sm'>
          Belum ada step untuk workflow ini
        </p>
      )}
    </div>
  );
}


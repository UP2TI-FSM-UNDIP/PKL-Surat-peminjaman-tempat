<?php

namespace App\Console\Commands;

use App\Models\Document;
use App\Models\DocumentLog;
use App\Models\Workflow;
use App\Services\WorkflowEngine;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;
use Throwable;

/** Alihkan dokumen yang masih berjalan ke tahap 1 alur persetujuan baru (idempoten). */
class RerouteInProgressWorkflow extends Command
{
    public const REROUTE_NOTE = 'Dialihkan otomatis ke alur persetujuan baru mulai tahap 1.';

    protected $signature = 'workflow:reroute-in-progress {--dry-run : Tampilkan jumlah dokumen tanpa mengubah data}';

    protected $description = 'Alihkan dokumen IN_PROGRESS Peminjaman Ruang Umum ke tahap 1 alur baru';

    public function handle(WorkflowEngine $engine): int
    {
        $workflow = Workflow::where('applies_to_category', 'UMUM')->first();

        if (!$workflow) {
            $this->error('Workflow Peminjaman Ruang Umum tidak ditemukan.');

            return self::FAILURE;
        }

        $workflow->load('steps');

        $documents = Document::with('currentHolder.role')
            ->where('workflow_id', $workflow->id)
            ->where('status', 'IN_PROGRESS')
            ->whereDoesntHave('logs', fn ($query) => $query
                ->where('action', 'UPDATED')
                ->where('note', self::REROUTE_NOTE))
            ->orderBy('id')
            ->get()
            ->filter(fn (Document $document) => $this->isOnOldFlow($document, $workflow))
            ->values();

        if ($this->option('dry-run')) {
            $this->info("Dry-run: {$documents->count()} dokumen akan dialihkan ke tahap 1.");

            return self::SUCCESS;
        }

        $moved = 0;
        $failed = 0;

        foreach ($documents as $document) {
            try {
                DB::transaction(function () use ($document, $engine, &$moved) {
                    DocumentLog::create([
                        'document_id' => $document->id,
                        'user_id' => null,
                        'action' => 'UPDATED',
                        'note' => self::REROUTE_NOTE,
                        'step_snapshot' => $document->current_step_order,
                    ]);

                    $engine->routeToStep($document, 1, $document->creator);
                    $moved++;
                });
            } catch (Throwable $e) {
                $failed++;
                $this->error("Dokumen #{$document->id} gagal dialihkan: {$e->getMessage()}");
            }
        }

        $this->info("Dialihkan: {$moved}" . ($failed > 0 ? " (gagal: {$failed})" : ''));

        return $failed > 0 ? self::FAILURE : self::SUCCESS;
    }

    private function isOnOldFlow(Document $document, Workflow $workflow): bool
    {
        $holder = $document->currentHolder;

        if (!$holder || !$holder->role?->slug) {
            return true;
        }

        $step = $workflow->steps->firstWhere('step_order', $document->current_step_order);

        if (!$step) {
            return true;
        }

        return $holder->role->slug !== $step->target_role_slug;
    }
}

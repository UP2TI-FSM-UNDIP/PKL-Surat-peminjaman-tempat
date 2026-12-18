<?php

namespace Tests\Feature;

use App\Console\Commands\RerouteInProgressWorkflow;
use App\Models\DocumentLog;
use Database\Seeders\BookingPolicySeeder;
use Database\Seeders\WorkflowSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\Feature\Concerns\CreatesReservationFixtures;
use Tests\TestCase;

class WorkflowRerouteCommandTest extends TestCase
{
    use RefreshDatabase, CreatesReservationFixtures;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed([BookingPolicySeeder::class, WorkflowSeeder::class]);

        foreach (['staff-akademik', 'spv-akademik', 'wadek1'] as $slug) {
            $this->userWithRole($slug);
        }
    }

    private function inFlightDocumentAtOldStep()
    {
        $document = $this->makeCompleteDraftReservation();
        Sanctum::actingAs($document->creator);
        $this->postJson("/api/documents/{$document->id}/submit")->assertOk();

        $oldHolder = $this->userWithRole('spv-sumberdaya');
        $document->fresh()->update([
            'current_step_order' => 2,
            'current_holder_id' => $oldHolder->id,
            'status' => 'IN_PROGRESS',
        ]);

        return $document->fresh();
    }

    public function test_dry_run_tidak_mengubah_dokumen(): void
    {
        $document = $this->inFlightDocumentAtOldStep();

        $this->artisan('workflow:reroute-in-progress --dry-run')->assertSuccessful();

        $document->refresh();
        $this->assertSame(2, $document->current_step_order);
        $this->assertDatabaseMissing('document_logs', [
            'document_id' => $document->id,
            'note' => RerouteInProgressWorkflow::REROUTE_NOTE,
        ]);
    }

    public function test_dokumen_in_progress_dialihkan_ke_tahap_satu_dan_idempoten(): void
    {
        $document = $this->inFlightDocumentAtOldStep();

        $this->artisan('workflow:reroute-in-progress')->assertSuccessful();

        $document->refresh();
        $this->assertSame(1, $document->current_step_order);
        $this->assertSame('IN_PROGRESS', $document->status);
        $this->assertSame(
            \App\Models\User::whereHas('role', fn ($q) => $q->where('slug', 'staff-akademik'))->value('id'),
            $document->current_holder_id,
        );
        $this->assertDatabaseHas('document_logs', [
            'document_id' => $document->id,
            'action' => 'UPDATED',
            'note' => RerouteInProgressWorkflow::REROUTE_NOTE,
        ]);

        // Setelah tahap 1 disetujui, menjalankan ulang perintah tidak mengembalikan dokumen ke tahap 1.
        $staff = \App\Models\User::whereHas('role', fn ($q) => $q->where('slug', 'staff-akademik'))->firstOrFail();
        Sanctum::actingAs($staff);
        $this->postJson("/api/documents/{$document->id}/approve", ['note' => 'OK'])->assertOk();
        $this->assertSame(2, $document->fresh()->current_step_order);

        $this->artisan('workflow:reroute-in-progress')->assertSuccessful();

        $this->assertSame(2, $document->fresh()->current_step_order);
        $this->assertSame(1, DocumentLog::where('document_id', $document->id)
            ->where('note', RerouteInProgressWorkflow::REROUTE_NOTE)
            ->count());
    }
    private function newFlowDocumentAtStep(int $targetStep)
    {
        $document = $this->makeCompleteDraftReservation();
        Sanctum::actingAs($document->creator);
        $this->postJson("/api/documents/{$document->id}/submit")->assertOk();

        if ($targetStep >= 2) {
            $staff = \App\Models\User::whereHas('role', fn ($q) => $q->where('slug', 'staff-akademik'))->firstOrFail();
            Sanctum::actingAs($staff);
            $this->postJson("/api/documents/{$document->id}/approve", ['note' => 'OK'])->assertOk();
        }
        if ($targetStep >= 3) {
            $spvAkademik = \App\Models\User::whereHas('role', fn ($q) => $q->where('slug', 'spv-akademik'))->firstOrFail();
            Sanctum::actingAs($spvAkademik);
            $this->postJson("/api/documents/{$document->id}/approve", ['note' => 'OK'])->assertOk();
        }

        return $document->fresh();
    }

    public function test_dokumen_alur_baru_di_tahap_dua_tidak_dialihkan(): void
    {
        $document = $this->newFlowDocumentAtStep(2);
        $holderId = $document->current_holder_id;
        $this->assertSame(2, $document->current_step_order);

        $this->artisan('workflow:reroute-in-progress')->assertSuccessful();

        $document->refresh();
        $this->assertSame(2, $document->current_step_order);
        $this->assertSame($holderId, $document->current_holder_id);
        $this->assertDatabaseMissing('document_logs', [
            'document_id' => $document->id,
            'note' => RerouteInProgressWorkflow::REROUTE_NOTE,
        ]);
    }

    public function test_dokumen_alur_baru_di_tahap_tiga_tidak_dialihkan(): void
    {
        $document = $this->newFlowDocumentAtStep(3);
        $holderId = $document->current_holder_id;
        $this->assertSame(3, $document->current_step_order);

        $this->artisan('workflow:reroute-in-progress')->assertSuccessful();

        $document->refresh();
        $this->assertSame(3, $document->current_step_order);
        $this->assertSame($holderId, $document->current_holder_id);
        $this->assertDatabaseMissing('document_logs', [
            'document_id' => $document->id,
            'note' => RerouteInProgressWorkflow::REROUTE_NOTE,
        ]);
    }
}

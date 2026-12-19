<?php

namespace Tests\Feature;

use App\Console\Commands\RerouteInProgressWorkflow;
use App\Models\DocumentLog;
use Database\Seeders\BookingPolicySeeder;
use Database\Seeders\WorkflowSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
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

    private function key($document): string
    {
        return $document->public_id ?: (string) $document->id;
    }

    private function submit($document): void
    {
        $this->actingAs($document->creator)
            ->post("/peminjam/pinjam/{$this->key($document)}/submit")
            ->assertSessionHasNoErrors()
            ->assertSessionHas('success', 'Peminjaman diajukan.');
    }

    private function approveAs(\App\Models\User $approver, $document): void
    {
        $role = $approver->role->slug;
        $this->actingAs($approver)
            ->post("/{$role}/{$this->key($document)}/approve", ['note' => 'OK'])
            ->assertRedirect("/{$role}")
            ->assertSessionHas('success', 'Keputusan tersimpan.');
    }

    private function inFlightDocumentAtOldStep()
    {
        $document = $this->makeCompleteDraftReservation();
        $this->submit($document);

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
        $this->approveAs($staff, $document);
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
        $this->submit($document);

        if ($targetStep >= 2) {
            $staff = \App\Models\User::whereHas('role', fn ($q) => $q->where('slug', 'staff-akademik'))->firstOrFail();
            $this->approveAs($staff, $document);
        }
        if ($targetStep >= 3) {
            $spvAkademik = \App\Models\User::whereHas('role', fn ($q) => $q->where('slug', 'spv-akademik'))->firstOrFail();
            $this->approveAs($spvAkademik, $document);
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

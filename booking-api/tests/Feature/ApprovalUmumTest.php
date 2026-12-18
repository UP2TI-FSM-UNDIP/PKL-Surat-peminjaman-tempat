<?php

namespace Tests\Feature;

use App\Models\Workflow;
use Database\Seeders\BookingPolicySeeder;
use Database\Seeders\WorkflowSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\Feature\Concerns\CreatesReservationFixtures;
use Tests\TestCase;

class ApprovalUmumTest extends TestCase
{
    use RefreshDatabase, CreatesReservationFixtures;

    /** @var array<string, \App\Models\User> */
    private array $approvers = [];

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed([BookingPolicySeeder::class, WorkflowSeeder::class]);

        foreach (['staff-akademik', 'spv-akademik', 'wadek1'] as $slug) {
            $this->approvers[$slug] = $this->userWithRole($slug);
        }
    }

    public function test_workflow_umum_memakai_alur_akademik_baru(): void
    {
        $steps = Workflow::where('applies_to_category', 'UMUM')
            ->firstOrFail()
            ->steps()
            ->orderBy('step_order')
            ->get();

        $this->assertSame(
            ['staff-akademik', 'spv-akademik', 'wadek1'],
            $steps->pluck('target_role_slug')->all(),
        );
        $this->assertSame(
            ['Verifikasi Staff Akademik', 'Persetujuan Supervisor Akademik', 'Persetujuan Wakil Dekan I'],
            $steps->pluck('step_name')->all(),
        );
    }

    public function test_umum_flow_reaches_approved_without_signature(): void
    {
        $document = $this->makeCompleteDraftReservation();
        $key = $document->public_id ?: (string) $document->id;

        $this->actingAs($document->creator)
            ->post("/peminjam/pinjam/{$key}/submit")
            ->assertRedirect("/peminjam/pinjam/{$key}")
            ->assertSessionHas('success', 'Peminjaman diajukan.');
        $this->assertDatabaseHas('documents', ['id' => $document->id, 'status' => 'IN_PROGRESS']);
        $this->assertSame($this->approvers['staff-akademik']->id, $document->fresh()->current_holder_id);
        $this->assertSame(1, $document->fresh()->current_step_order);

        foreach ($this->approvers as $slug => $approver) {
            $this->actingAs($approver)
                ->post("/{$slug}/{$key}/approve", ['note' => 'OK'])
                ->assertRedirect("/{$slug}");
        }

        $this->assertDatabaseHas('documents', ['id' => $document->id, 'status' => 'APPROVED']);
        $this->assertDatabaseHas('room_bookings', ['document_id' => $document->id, 'status' => 'APPROVED']);

        $booking = $document->roomBookings()->first();
        $this->actingAs($document->creator)->getJson("/room-bookings/{$booking->id}/receipt")->assertOk();
    }
}

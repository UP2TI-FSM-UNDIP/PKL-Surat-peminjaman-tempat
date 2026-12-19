<?php

namespace Tests\Feature;

use App\Models\BookingPolicy;
use App\Models\Workflow;
use Database\Seeders\BookingPolicySeeder;
use Database\Seeders\WorkflowSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\Feature\Concerns\CreatesReservationFixtures;
use Tests\TestCase;

class AdminWorkflowPolicyPagesTest extends TestCase
{
    use RefreshDatabase, CreatesReservationFixtures;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed([BookingPolicySeeder::class, WorkflowSeeder::class]);
    }

    private function policyPayload(array $overrides = []): array
    {
        return array_merge([
            'name' => 'Kebijakan Uji',
            'min_booking_days' => 1,
            'max_dates_per_room' => 10,
            'max_rooms_per_date' => 5,
            'max_total_room_hours' => null,
            'tiers' => [
                ['min_days_before' => 15, 'deadline_offset' => 14, 'label' => 'E2E'],
                ['min_days_before' => 1, 'deadline_offset' => 1, 'label' => null],
            ],
        ], $overrides);
    }

    public function test_workflow_dan_kebijakan_hanya_untuk_admin(): void
    {
        $workflow = Workflow::first();

        foreach (['peminjam', 'staff-akademik', 'spv-akademik', 'wadek1', 'spv-sumberdaya'] as $slug) {
            $user = $this->userWithRole($slug);
            $this->actingAs($user)->get('/admin/workflows')->assertRedirect('/peminjam');
            $this->actingAs($user)->get('/admin/kebijakan-peminjaman')->assertRedirect('/peminjam');
            $this->actingAs($user)->put('/admin/kebijakan-peminjaman', $this->policyPayload())->assertForbidden();
            $this->actingAs($user)->post("/admin/workflows/{$workflow->id}/steps", [])->assertForbidden();
        }
    }

    public function test_halaman_workflow_memuat_workflow_dan_role(): void
    {
        $this->actingAs($this->userWithRole('admin'))
            ->get('/admin/workflows')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('admin/workflows/index')
                ->has('workflows', 1)
                ->where('workflows.0.applies_to_category', 'UMUM')
                ->has('workflows.0.steps', 3)
                ->has('roles', 1));
    }

    public function test_ubah_workflow_dan_kelola_step(): void
    {
        $admin = $this->userWithRole('admin');
        $workflow = Workflow::first();

        $this->actingAs($admin)
            ->from('/admin/workflows')
            ->put("/admin/workflows/{$workflow->id}", ['name' => 'Alur Baru', 'description' => 'Desk'])
            ->assertRedirect('/admin/workflows')
            ->assertSessionMissing('error');
        $this->assertSame('Alur Baru', $workflow->fresh()->name);

        $this->actingAs($admin)
            ->from('/admin/workflows')
            ->post("/admin/workflows/{$workflow->id}/steps", [
                'step_order' => 4, 'step_name' => 'Cek Admin', 'target_role_slug' => 'admin', 'scope_type' => 'SELF',
            ])
            ->assertRedirect('/admin/workflows');
        $step = $workflow->steps()->where('step_name', 'Cek Admin')->firstOrFail();
        $this->assertDatabaseHas('workflow_steps', ['id' => $step->id, 'step_order' => 4]);

        $this->actingAs($admin)
            ->from('/admin/workflows')
            ->put("/admin/workflows/{$workflow->id}/steps/{$step->id}", ['step_name' => 'Cek Admin 2', 'scope_type' => 'SPECIFIC_CATEGORY', 'target_category_lookup' => 'HMD'])
            ->assertRedirect('/admin/workflows');
        $this->assertSame('Cek Admin 2', $step->fresh()->step_name);

        $this->actingAs($admin)
            ->from('/admin/workflows')
            ->post("/admin/workflows/{$workflow->id}/steps", ['step_name' => 'Tanpa role'])
            ->assertSessionHasErrors(['step_order', 'target_role_slug', 'scope_type']);

        $this->actingAs($admin)->from('/admin/workflows')->delete("/admin/workflows/{$workflow->id}/steps/{$step->id}")->assertRedirect('/admin/workflows');
        $this->assertModelMissing($step);
    }

    public function test_workflow_non_umum_tidak_bisa_diubah(): void
    {
        $workflow = Workflow::create(['name' => 'Alur HMD', 'applies_to_category' => 'HMD']);

        $this->actingAs($this->userWithRole('admin'))
            ->from('/admin/workflows')
            ->put("/admin/workflows/{$workflow->id}", ['name' => 'Ganti'])
            ->assertRedirect('/admin/workflows')
            ->assertSessionHas('error', 'Hanya workflow UMUM yang dapat diubah.');
        $this->assertSame('Alur HMD', $workflow->fresh()->name);
    }

    public function test_halaman_kebijakan_memuat_policy_aktif_dan_audit(): void
    {
        $admin = $this->userWithRole('admin');
        $this->actingAs($admin)->put('/admin/kebijakan-peminjaman', $this->policyPayload());

        $this->actingAs($admin)
            ->get('/admin/kebijakan-peminjaman')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('admin/kebijakan-peminjaman')
                ->where('policy.name', 'Kebijakan Uji')
                ->has('policy.tiers', 2)
                ->where('audits.0.action', 'UPDATED')
                ->where('audits.0.user.name', $admin->name)
                ->where('recalc', null));
    }

    public function test_simpan_kebijakan_membuat_versi_baru_dan_flash(): void
    {
        $before = BookingPolicy::where('is_active', true)->value('id');

        $this->actingAs($this->userWithRole('admin'))
            ->from('/admin/kebijakan-peminjaman')
            ->put('/admin/kebijakan-peminjaman', $this->policyPayload())
            ->assertRedirect('/admin/kebijakan-peminjaman')
            ->assertSessionHas('success', 'Kebijakan berlaku untuk reservasi baru.');

        $this->assertNotSame($before, BookingPolicy::where('is_active', true)->value('id'));
        $this->assertDatabaseHas('booking_policy_audits', ['action' => 'UPDATED']);
    }

    public function test_simpan_kebijakan_tidak_valid_kembali_ke_errors(): void
    {
        $this->actingAs($this->userWithRole('admin'))
            ->from('/admin/kebijakan-peminjaman')
            ->put('/admin/kebijakan-peminjaman', $this->policyPayload(['tiers' => []]))
            ->assertSessionHasErrors('tiers');
    }

    public function test_hitung_ulang_dry_run_lewat_flash_lalu_terapkan(): void
    {
        $this->makeDraftReservation();
        $admin = $this->userWithRole('admin');
        $policyId = BookingPolicy::where('is_active', true)->value('id');

        $this->actingAs($admin)
            ->from('/admin/kebijakan-peminjaman')
            ->post('/admin/kebijakan-peminjaman/recalculate', ['dry_run' => true, 'policy_id' => $policyId])
            ->assertRedirect('/admin/kebijakan-peminjaman')
            ->assertSessionHas('recalc.count', 1);

        $this->actingAs($admin)
            ->withSession(['recalc' => ['count' => 1, 'affected' => [['document_id' => 1, 'deadline' => '2026-12-01']]]])
            ->get('/admin/kebijakan-peminjaman')
            ->assertInertia(fn (Assert $page) => $page->where('recalc.count', 1)->has('recalc.affected', 1));

        $this->actingAs($admin)
            ->from('/admin/kebijakan-peminjaman')
            ->post('/admin/kebijakan-peminjaman/recalculate', ['dry_run' => false, 'policy_id' => $policyId])
            ->assertSessionHas('success', '1 dokumen diperbarui.');
        $this->assertDatabaseHas('booking_policy_audits', ['action' => 'RECALCULATED']);
    }
}

<?php

namespace Tests\Feature;

use App\Models\Document;
use App\Models\Role;
use App\Models\Unit;
use App\Models\User;
use App\Models\Workflow;
use Database\Seeders\BookingPolicySeeder;
use Database\Seeders\WorkflowSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class AdminCrudTest extends TestCase
{
    use RefreshDatabase;

    private User $admin;

    private User $peminjam;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed([BookingPolicySeeder::class, WorkflowSeeder::class]);

        $this->admin = $this->userWithRole('admin');
        $this->peminjam = $this->userWithRole('peminjam');
    }

    private function userWithRole(string $slug): User
    {
        $role = Role::firstOrCreate(['slug' => $slug], ['name' => $slug]);
        $unit = Unit::firstOrCreate(['code' => 'FSM'], ['name' => 'FSM', 'category' => 'FAKULTAS']);

        return User::factory()->create([
            'role_id' => $role->id,
            'unit_id' => $unit->id,
            'is_profile_completed' => true,
        ]);
    }

    private function unit(string $code = 'UNIT-UJI', ?int $parentId = null): Unit
    {
        return Unit::create([
            'name' => 'Unit ' . $code,
            'code' => $code,
            'category' => 'DEPARTEMEN',
            'parent_id' => $parentId,
        ]);
    }

    public function test_unit_with_children_cannot_be_deleted(): void
    {
        $parent = $this->unit('PARENT');
        $this->unit('CHILD', $parent->id);

        $this->actingAs($this->admin)
            ->from('/admin/units')
            ->delete("/admin/units/{$parent->id}")
            ->assertRedirect('/admin/units')
            ->assertSessionHas('error', 'Tidak dapat menghapus unit yang masih memiliki sub-unit');
        $this->assertDatabaseHas('units', ['id' => $parent->id]);
    }

    public function test_user_holding_active_document_cannot_be_deleted(): void
    {
        $workflow = Workflow::where('applies_to_category', 'UMUM')->firstOrFail();
        $holder = $this->userWithRole('spv-sumberdaya');

        Document::create([
            'title' => 'Dokumen Uji',
            'unit_id' => $holder->unit_id,
            'creator_id' => $this->peminjam->id,
            'workflow_id' => $workflow->id,
            'current_step_order' => 1,
            'current_holder_id' => $holder->id,
            'status' => 'IN_PROGRESS',
        ]);

        $this->actingAs($this->admin)
            ->from('/admin/users')
            ->delete("/admin/users/{$holder->id}")
            ->assertRedirect('/admin/users')
            ->assertSessionHas('error', 'Tidak dapat menghapus user yang sedang memegang dokumen aktif');
        $this->assertModelExists($holder);
    }

    public function test_admin_can_list_and_show_role(): void
    {
        $role = Role::where('slug', 'peminjam')->firstOrFail();

        // Role read-only dibaca dari prop `roles` halaman user, yang juga dipakai sebagai pilihan filter.
        $this->actingAs($this->admin)
            ->get('/admin/users')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->has('roles', 2)
                ->where('roles.1.id', $role->id)
                ->where('roles.1.slug', 'peminjam'));
    }

    public function test_admin_can_read_dashboard_stats(): void
    {
        // Stats dashboard dibaca dari prop `stats` pada GET /admin.
        $this->actingAs($this->admin)
            ->get('/admin')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('admin/index')
                ->where('stats.pending_approvals', 0)
                ->where('stats.active_rooms', 0)
                ->where('stats.total_users', 2));
    }

    public function test_borrower_cannot_read_dashboard_stats(): void
    {
        $this->actingAs($this->peminjam)->get('/admin')->assertRedirect('/peminjam');
    }

    public function test_admin_can_use_policy_page_and_dry_run_recalculate(): void
    {
        // Simulasi deadline dihitung di browser dan diuji di resources/js/lib/policyRules.test.ts.
        $this->actingAs($this->admin)
            ->get('/admin/kebijakan-peminjaman')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('admin/kebijakan-peminjaman')
                ->has('policy')
                ->has('audits'));

        $this->from('/admin/kebijakan-peminjaman')
            ->post('/admin/kebijakan-peminjaman/recalculate', ['dry_run' => true])
            ->assertRedirect('/admin/kebijakan-peminjaman')
            ->assertSessionHas('recalc.count', 0);
    }
}

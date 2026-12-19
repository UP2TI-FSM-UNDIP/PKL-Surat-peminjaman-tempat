<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class BookingPolicyAdminTest extends TestCase
{
    use RefreshDatabase;

    public function test_admin_can_save_policy_and_audit_is_written(): void
    {
        $role = \App\Models\Role::create(['name' => 'Admin', 'slug' => 'admin']);
        $unit = \App\Models\Unit::create(['name' => 'FSM', 'code' => 'FSM', 'category' => 'FAKULTAS']);
        $admin = \App\Models\User::factory()->create(['role_id' => $role->id, 'unit_id' => $unit->id, 'is_profile_completed' => true]);
        $this->actingAs($admin);

        $this->from('/admin/kebijakan-peminjaman')
            ->put('/admin/kebijakan-peminjaman', [
                'name' => 'Kebijakan Uji',
                'min_booking_days' => 1,
                'max_dates_per_room' => 10,
                'max_rooms_per_date' => 5,
                'tiers' => [
                    ['min_days_before' => 15, 'deadline_offset' => 14],
                    ['min_days_before' => 1, 'deadline_offset' => 1],
                ],
            ])
            ->assertRedirect('/admin/kebijakan-peminjaman')
            ->assertSessionHas('success', 'Kebijakan berlaku untuk reservasi baru.');

        $this->assertDatabaseCount('booking_policies', 1);
        $this->assertDatabaseHas('booking_policy_audits', ['action' => 'CREATED']);

        // Audit dibaca dari prop `audits` halaman kebijakan.
        $this->get('/admin/kebijakan-peminjaman')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page->where('audits.0.user.name', $admin->name));
    }
}

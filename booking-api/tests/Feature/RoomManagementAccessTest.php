<?php

namespace Tests\Feature;

use App\Models\Role;
use App\Models\Room;
use App\Models\Unit;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class RoomManagementAccessTest extends TestCase
{
    use RefreshDatabase;

    private function userWithRole(string $slug): User
    {
        $role = Role::create(['name' => $slug, 'slug' => $slug]);
        $unit = Unit::create(['name' => 'FSM', 'code' => 'FSM-' . $slug, 'category' => 'FAKULTAS']);

        return User::factory()->create([
            'role_id' => $role->id,
            'unit_id' => $unit->id,
            'is_profile_completed' => true,
        ]);
    }

    public function test_allowed_roles_can_update_room(): void
    {
        foreach (['admin', 'staff-akademik', 'spv-akademik', 'wadek1', 'spv-sumberdaya'] as $slug) {
            $this->actingAs($this->userWithRole($slug));
            $room = Room::create(['name' => 'Ruang ' . $slug, 'code' => 'R-' . $slug, 'status' => 'ACTIVE']);

            $this->from('/admin/rooms')
                ->put("/admin/rooms/{$room->id}", ['name' => 'Diubah'])
                ->assertRedirect('/admin/rooms')
                ->assertSessionHasNoErrors();
            $this->assertSame('Diubah', $room->fresh()->name);
        }
    }

    public function test_allowed_roles_can_delete_room(): void
    {
        foreach (['admin', 'staff-akademik', 'spv-akademik', 'wadek1', 'spv-sumberdaya'] as $slug) {
            $this->actingAs($this->userWithRole($slug));
            $room = Room::create(['name' => 'Ruang ' . $slug, 'code' => 'R-' . $slug, 'status' => 'ACTIVE']);

            $this->from('/admin/rooms')
                ->delete("/admin/rooms/{$room->id}")
                ->assertRedirect('/admin/rooms');
            $this->assertSoftDeleted($room);
        }
    }

    public function test_borrowers_cannot_update_room(): void
    {
        foreach (['peminjam', 'dosen'] as $slug) {
            $this->actingAs($this->userWithRole($slug));
            $room = Room::create(['name' => 'Ruang ' . $slug, 'code' => 'R-' . $slug, 'status' => 'ACTIVE']);

            $this->put("/admin/rooms/{$room->id}", ['name' => 'Diubah'])->assertForbidden();
        }
    }
}

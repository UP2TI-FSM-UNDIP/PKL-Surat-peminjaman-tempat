<?php

namespace Tests\Feature;

use App\Models\Role;
use App\Models\Room;
use App\Models\Unit;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class RoomAdminFieldsTest extends TestCase
{
    use RefreshDatabase;

    private function admin(): User
    {
        $role = Role::create(['name' => 'Admin', 'slug' => 'admin']);
        $unit = Unit::create([
            'name' => 'Fakultas Sains dan Matematika',
            'code' => 'FAKULTAS',
            'category' => 'FAKULTAS',
        ]);

        return User::factory()->create([
            'role_id' => $role->id,
            'unit_id' => $unit->id,
            'is_profile_completed' => true,
        ]);
    }

    public function test_admin_dapat_menyimpan_field_weekday_dan_nilai_null(): void
    {
        $admin = $this->admin();

        $room = Room::create([
            'name' => 'Ruang Uji',
            'code' => 'UJI-01',
            'capacity' => null,
            'status' => 'ACTIVE',
        ]);

        $this->actingAs($admin)
            ->from('/admin/rooms')
            ->put("/admin/rooms/{$room->id}", [
                'type' => 'SIDANG',
                'is_bookable_weekday' => true,
                'weekday_max_end_time' => '18:00',
                'adjacent_group' => 'A1',
                'adjacent_position' => 1,
                'capacity' => null,
                'status' => 'MAINTENANCE',
            ])
            ->assertRedirect('/admin/rooms')
            ->assertSessionHasNoErrors();

        $fresh = $room->fresh();
        $this->assertSame('SIDANG', $fresh->type);
        $this->assertTrue($fresh->is_bookable_weekday);
        $this->assertSame('18:00', $fresh->weekday_max_end_time);
        $this->assertNull($fresh->capacity);
        $this->assertSame('MAINTENANCE', $fresh->status);
        $this->assertSame('A1', $fresh->adjacent_group);
        $this->assertSame(1, $fresh->adjacent_position);

        // Nilai yang sama terbaca di prop `rooms`; `weekday_seeded_at` disembunyikan model.
        $this->actingAs($admin)
            ->get('/admin/rooms')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->has('rooms', 1)
                ->where('rooms.0.code', 'UJI-01')
                ->where('rooms.0.weekday_max_end_time', '18:00')
                ->where('rooms.0.adjacent_group', 'A1')
                ->where('rooms.0.adjacent_position', 1)
                ->missing('rooms.0.weekday_seeded_at'));
    }

    public function test_admin_dapat_mengosongkan_field_weekday(): void
    {
        $admin = $this->admin();

        $room = Room::create([
            'name' => 'Ruang Uji',
            'code' => 'UJI-02',
            'capacity' => null,
            'status' => 'ACTIVE',
            'type' => 'SIDANG',
            'is_bookable_weekday' => true,
            'weekday_max_end_time' => '16:30',
            'adjacent_group' => 'A1',
            'adjacent_position' => 1,
        ]);

        $this->actingAs($admin)
            ->from('/admin/rooms')
            ->put("/admin/rooms/{$room->id}", [
                'type' => null,
                'weekday_max_end_time' => null,
                'adjacent_group' => null,
                'adjacent_position' => null,
            ])
            ->assertRedirect('/admin/rooms')
            ->assertSessionHasNoErrors();

        $fresh = $room->fresh();
        $this->assertNull($fresh->type);
        $this->assertNull($fresh->weekday_max_end_time);
        $this->assertNull($fresh->adjacent_group);
        $this->assertNull($fresh->adjacent_position);
    }

    public function test_tipe_lapangan_diterima_request_ruang(): void
    {
        $this->actingAs($this->admin());

        $room = Room::create([
            'name' => 'Ruang Uji Lapangan',
            'code' => 'UJI-LAP',
            'capacity' => null,
            'status' => 'ACTIVE',
        ]);

        $this->from('/admin/rooms')
            ->put("/admin/rooms/{$room->id}", ['type' => 'LAPANGAN'])
            ->assertRedirect('/admin/rooms')
            ->assertSessionHasNoErrors();
        $this->assertSame('LAPANGAN', $room->fresh()->type);

        $this->from('/admin/rooms')
            ->post('/admin/rooms', [
                'name' => 'Lapangan Baru',
                'code' => 'LAP-UJI',
                'type' => 'LAPANGAN',
            ])
            ->assertRedirect('/admin/rooms')
            ->assertSessionHasNoErrors();
        $this->assertDatabaseHas('rooms', ['code' => 'LAP-UJI', 'type' => 'LAPANGAN']);
    }

    public function test_pengguna_biasa_tidak_boleh_mengubah_ruang(): void
    {
        $role = Role::create(['name' => 'Peminjam', 'slug' => 'peminjam']);
        $unit = Unit::create([
            'name' => 'Fakultas Sains dan Matematika',
            'code' => 'FAKULTAS',
            'category' => 'FAKULTAS',
        ]);
        $user = User::factory()->create([
            'role_id' => $role->id,
            'unit_id' => $unit->id,
            'is_profile_completed' => true,
        ]);

        $room = Room::create([
            'name' => 'Ruang Uji',
            'code' => 'UJI-03',
            'capacity' => 10,
            'status' => 'ACTIVE',
        ]);

        $this->actingAs($user)
            ->put("/admin/rooms/{$room->id}", ['name' => 'Diubah'])
            ->assertForbidden();
    }

    public function test_tanpa_autentikasi_diarahkan_ke_landing(): void
    {
        $room = Room::create([
            'name' => 'Ruang Uji',
            'code' => 'UJI-04',
            'capacity' => 10,
            'status' => 'ACTIVE',
        ]);

        // Tamu ditolak oleh middleware `auth` dan dikirim ke landing (bootstrap/app.php).
        $this->put("/admin/rooms/{$room->id}", ['name' => 'Diubah'])
            ->assertRedirect('/');
        $this->assertSame('Ruang Uji', $room->fresh()->name);
    }
}

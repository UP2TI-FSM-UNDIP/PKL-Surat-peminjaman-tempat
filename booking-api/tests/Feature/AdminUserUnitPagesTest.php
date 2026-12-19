<?php

namespace Tests\Feature;

use App\Models\Role;
use App\Models\Unit;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\Feature\Concerns\CreatesReservationFixtures;
use Tests\TestCase;

class AdminUserUnitPagesTest extends TestCase
{
    use RefreshDatabase, CreatesReservationFixtures;

    private function inertiaVersion(User $user, string $path): string
    {
        return (string) $this->actingAs($user)->get($path)->viewData('page')['version'];
    }

    public function test_users_dan_units_hanya_untuk_admin(): void
    {
        $target = $this->userWithRole('peminjam');

        foreach (['peminjam', 'wadek1', 'spv-sumberdaya'] as $slug) {
            $user = $this->userWithRole($slug);
            $this->actingAs($user)->get('/admin/users')->assertRedirect('/peminjam');
            $this->actingAs($user)->get('/admin/units')->assertRedirect('/peminjam');
            $this->actingAs($user)->delete("/admin/users/{$target->id}")->assertForbidden();
            $this->actingAs($user)->post('/admin/units', ['name' => 'X', 'code' => 'X', 'category' => 'HMD'])->assertForbidden();
            $this->actingAs($user)->post('/admin/users', [
                'name' => 'User Baru',
                'email' => 'user.baru@example.test',
                'password' => 'password123',
                'role_id' => $target->role_id,
                'unit_id' => $target->unit_id,
            ])->assertForbidden();
        }

        $this->assertDatabaseMissing('users', ['email' => 'user.baru@example.test']);
    }

    public function test_daftar_user_dipaginasi_dan_difilter(): void
    {
        $admin = $this->userWithRole('admin');
        User::factory()->count(11)->create(['role_id' => $admin->role_id, 'unit_id' => $admin->unit_id]);
        $dosen = $this->userWithRole('dosen');
        $dosen->update(['name' => 'Dosen Cari']);

        $this->actingAs($admin)
            ->get('/admin/users')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('admin/users/index')
                ->has('users', 10)
                ->where('pagination.total', 13)
                ->where('pagination.last_page', 2)
                ->where('filters.role_id', 'all')
                ->has('roles', 2)
                ->has('units', 1));

        $this->actingAs($admin)
            ->get("/admin/users?search=Cari&role_id={$dosen->role_id}&page=1")
            ->assertInertia(fn (Assert $page) => $page
                ->has('users', 1)
                ->where('users.0.id', $dosen->id)
                ->where('users.0.role.slug', 'dosen')
                ->where('filters.search', 'Cari')
                ->where('filters.role_id', (string) $dosen->role_id));

        $this->actingAs($admin)
            ->get('/admin/users?page=2')
            ->assertInertia(fn (Assert $page) => $page->has('users', 3)->where('pagination.current_page', 2));
    }

    public function test_tambah_ubah_hapus_user(): void
    {
        $admin = $this->userWithRole('admin');
        $role = Role::firstOrCreate(['slug' => 'peminjam'], ['name' => 'Mahasiswa']);

        $this->actingAs($admin)
            ->from('/admin/users')
            ->post('/admin/users', [
                'name' => 'User Baru',
                'email' => 'baru@example.test',
                'password' => 'password123',
                'role_id' => $role->id,
                'unit_id' => $admin->unit_id,
            ])
            ->assertRedirect('/admin/users')
            ->assertSessionHasNoErrors();
        $user = User::where('email', 'baru@example.test')->firstOrFail();

        $this->actingAs($admin)
            ->from('/admin/users')
            ->put("/admin/users/{$user->id}", ['name' => 'User Ganti', 'email' => 'baru@example.test', 'role_id' => $role->id, 'unit_id' => $admin->unit_id])
            ->assertRedirect('/admin/users');
        $this->assertSame('User Ganti', $user->fresh()->name);

        $this->actingAs($admin)
            ->from('/admin/users')
            ->post('/admin/users', ['name' => 'Dup', 'email' => 'baru@example.test', 'password' => 'password123', 'role_id' => $role->id, 'unit_id' => $admin->unit_id])
            ->assertSessionHasErrors('email');

        $this->actingAs($admin)->from('/admin/users')->delete("/admin/users/{$user->id}")->assertRedirect('/admin/users');
        $this->assertModelMissing($user);
    }

    public function test_admin_tidak_bisa_menghapus_diri_sendiri(): void
    {
        $admin = $this->userWithRole('admin');

        $this->actingAs($admin)
            ->from('/admin/users')
            ->delete("/admin/users/{$admin->id}")
            ->assertRedirect('/admin/users')
            ->assertSessionHas('error', 'Tidak dapat menghapus akun sendiri');
        $this->assertModelExists($admin);
    }

    public function test_daftar_unit_dan_anggota_lewat_partial_reload(): void
    {
        $admin = $this->userWithRole('admin');
        $child = Unit::create(['name' => 'HMD IF', 'code' => 'HMD-IF', 'category' => 'HMD', 'parent_id' => $admin->unit_id]);

        $this->actingAs($admin)
            ->get('/admin/units')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('admin/units/index')
                ->has('units', 2)
                ->where('units.1.parent.code', 'FSM')
                ->has('units.0.children', 1)
                ->missing('members'));

        $version = $this->inertiaVersion($admin, '/admin/units');
        $this->actingAs($admin)
            ->get("/admin/units?unit={$admin->unit_id}", [
                'X-Inertia' => 'true',
                'X-Inertia-Version' => $version,
                'X-Inertia-Partial-Component' => 'admin/units/index',
                'X-Inertia-Partial-Data' => 'members',
            ])
            ->assertOk()
            ->assertJsonCount(1, 'props.members')
            ->assertJsonPath('props.members.0.id', $admin->id);

        $this->assertNotNull($child->id);
    }

    public function test_tambah_ubah_hapus_unit_dan_aturan_hapus(): void
    {
        $admin = $this->userWithRole('admin');

        $this->actingAs($admin)
            ->from('/admin/units')
            ->post('/admin/units', ['name' => 'UKM Robot', 'code' => 'UKM-R', 'category' => 'UKM', 'parent_id' => $admin->unit_id])
            ->assertRedirect('/admin/units')
            ->assertSessionHasNoErrors();
        $unit = Unit::where('code', 'UKM-R')->firstOrFail();

        $this->actingAs($admin)
            ->from('/admin/units')
            ->put("/admin/units/{$unit->id}", ['name' => 'UKM Robotika', 'category' => 'UKM'])
            ->assertRedirect('/admin/units');
        $this->assertSame('UKM Robotika', $unit->fresh()->name);

        $this->actingAs($admin)
            ->from('/admin/units')
            ->delete("/admin/units/{$admin->unit_id}")
            ->assertRedirect('/admin/units')
            ->assertSessionHas('error', 'Tidak dapat menghapus unit yang masih memiliki user');
        $this->assertDatabaseHas('units', ['id' => $admin->unit_id]);

        $this->actingAs($admin)->from('/admin/units')->delete("/admin/units/{$unit->id}")->assertRedirect('/admin/units');
        $this->assertModelMissing($unit);
    }
}

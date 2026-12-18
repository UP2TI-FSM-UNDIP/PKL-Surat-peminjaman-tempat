<?php

namespace Tests\Feature;

use App\Models\Role;
use App\Models\Unit;
use App\Models\User;
use App\Support\RoleHome;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Route;
use Tests\TestCase;

class RoleAccessTest extends TestCase
{
    use RefreshDatabase;

    private function userWithRole(?string $slug): User
    {
        $role = $slug ? Role::firstOrCreate(['slug' => $slug], ['name' => $slug]) : null;
        $unit = Unit::firstOrCreate(['code' => 'FSM'], ['name' => 'FSM', 'category' => 'FAKULTAS']);

        return User::factory()->create([
            'role_id' => $role?->id,
            'unit_id' => $unit->id,
            'is_profile_completed' => true,
        ]);
    }

    public function test_role_home_memetakan_enam_role_dan_pending(): void
    {
        $this->assertSame('/admin', RoleHome::path('admin'));
        $this->assertSame('/peminjam', RoleHome::path('wadek1'));
        $this->assertSame('/peminjam', RoleHome::path('spv-sumberdaya'));
        $this->assertSame('/peminjam', RoleHome::path('dosen'));
        $this->assertSame('/menunggu-role', RoleHome::path(null));
        $this->assertSame('/peminjam', RoleHome::path('tidak-dikenal'));
    }

    public function test_tamu_diarahkan_ke_landing(): void
    {
        Route::middleware(['web', 'auth'])->get('/__probe/auth', fn () => 'ok');

        $this->get('/__probe/auth')->assertRedirect('/');
    }

    public function test_user_login_di_landing_diarahkan_ke_home_role(): void
    {
        $user = $this->userWithRole('peminjam');

        $this->actingAs($user)->get('/')->assertRedirect('/peminjam');
    }

    public function test_middleware_role_strict_menolak_role_lain(): void
    {
        Route::middleware(['web', 'auth', 'role:admin'])->get('/__probe/admin', fn () => 'ok');

        $this->actingAs($this->userWithRole('admin'))->get('/__probe/admin')->assertOk();
        $this->actingAs($this->userWithRole('wadek1'))->get('/__probe/admin')->assertForbidden();
    }

    public function test_role_pending_mendapat_403_html_dan_json(): void
    {
        Route::middleware(['web', 'auth', 'role.assigned'])->get('/__probe/page', fn () => 'ok');

        $user = $this->userWithRole(null);

        $this->actingAs($user)->get('/__probe/page')
            ->assertForbidden()
            ->assertHeader('Content-Type', 'text/html; charset=UTF-8');

        // Cabang JSON: request ber-Accept JSON ke halaman admin mendapat 403 dengan pesan.
        $this->actingAs($user)->getJson('/admin/rooms')
            ->assertForbidden()
            ->assertJsonPath('message', 'Akun Anda menunggu penetapan role oleh admin.');

        // Cabang HTML di halaman sungguhan: beranda peminjam tetap 403.
        $this->actingAs($user)->get('/peminjam')->assertForbidden();
    }

    public function test_semua_role_peminjam_boleh_membuka_beranda_peminjam(): void
    {
        foreach (['peminjam', 'dosen', 'admin', 'spv-sumberdaya', 'staff-akademik', 'spv-akademik', 'wadek1'] as $slug) {
            $this->actingAs($this->userWithRole($slug))->get('/peminjam')->assertOk();
        }
    }
}

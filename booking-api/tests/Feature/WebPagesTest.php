<?php

namespace Tests\Feature;

use App\Models\Role;
use App\Models\Unit;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class WebPagesTest extends TestCase
{
    use RefreshDatabase;

    private function user(string $slug = 'peminjam', bool $completed = true): User
    {
        $role = Role::create(['slug' => $slug, 'name' => $slug]);
        $unit = Unit::create(['code' => 'FSM', 'name' => 'FSM', 'category' => 'FAKULTAS']);

        return User::factory()->create([
            'role_id' => $role->id,
            'unit_id' => $unit->id,
            'is_profile_completed' => $completed,
        ]);
    }

    public function test_tamu_melihat_landing(): void
    {
        $this->get('/')->assertOk()
            ->assertInertia(fn (Assert $page) => $page->component('landing'));
    }

    public function test_user_pending_melihat_halaman_menunggu_role(): void
    {
        $user = $this->user('peminjam', false);
        $user->update(['role_id' => null]);

        $this->actingAs($user)->get('/menunggu-role')->assertOk()
            ->assertInertia(fn (Assert $page) => $page->component('menunggu-role'));
    }

    public function test_user_melengkapi_profil(): void
    {
        $user = $this->user();

        $this->actingAs($user)
            ->from('/peminjam')
            ->patch('/profile', [
                'name' => 'Nama Baru',
                'nim_nip' => '123456789012345678',
            ])
            ->assertRedirect('/peminjam');

        // Nama mengikuti SSO dan tidak bisa diubah lewat profil.
        $this->assertSame($user->name, $user->fresh()->name);
        $this->assertSame('123456789012345678', $user->fresh()->nim_nip);
        $this->assertTrue($user->fresh()->is_profile_completed);
    }

    public function test_admin_mendapat_dashboard_admin(): void
    {
        $this->actingAs($this->user('admin'))
            ->get('/admin')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page->component('admin/index'));
    }
}

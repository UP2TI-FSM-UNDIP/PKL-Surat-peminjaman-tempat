<?php

namespace Tests\Feature;

use App\Models\Role;
use App\Models\Unit;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class AuthSessionTest extends TestCase
{
    use RefreshDatabase;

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

    public function test_logout_session_mengakhiri_akses_halaman_admin(): void
    {
        config(['auth.local_login' => 'all']);
        $user = $this->userWithRole('admin');

        $this->post('/login', ['email' => $user->email, 'password' => 'password'])
            ->assertRedirect('/admin');

        $this->app['auth']->forgetGuards();
        $this->get('/admin')->assertOk();

        $this->post('/logout')->assertRedirect('/');

        $this->app['auth']->forgetGuards();
        $this->assertGuest('web');

        // Setelah logout, tamu yang membuka halaman admin dikembalikan ke landing.
        $this->get('/admin')->assertRedirect('/');
    }

    public function test_authenticated_user_can_read_own_profile(): void
    {
        $user = $this->userWithRole('peminjam');

        $this->actingAs($user)
            ->get('/peminjam')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page->where('auth.user.email', $user->email));
    }

    public function test_session_logout_tidak_menyentuh_token_lain(): void
    {
        config(['auth.local_login' => 'all']);
        $user = $this->userWithRole('peminjam');
        $user->createToken('lama');

        // Session nyata dari login web, bukan actingAs(), agar assertGuest
        // di bawah benar-benar menguji invalidasi session.
        $this->post('/login', ['email' => $user->email, 'password' => 'password'])
            ->assertRedirect('/peminjam');

        $this->app['auth']->forgetGuards();
        $this->assertAuthenticatedAs($user, 'web');

        $this->post('/logout')->assertRedirect('/');

        $this->app['auth']->forgetGuards();

        $this->assertGuest();
        $this->assertDatabaseCount('personal_access_tokens', 1);
    }
}

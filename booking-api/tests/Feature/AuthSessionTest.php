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

    public function test_masa_session_default_480_menit_seperti_token_main(): void
    {
        // main: token Sanctum 480 menit (config/sanctum.php).
        $this->assertSame(480, config('session.lifetime'));
    }

    public function test_throttle_login_lokal_kembali_sebagai_error_field_seperti_main(): void
    {
        config(['auth.local_login' => 'all']);
        $user = $this->userWithRole('admin');

        for ($i = 0; $i < 5; $i++) {
            $this->from('/')->post('/login', ['email' => $user->email, 'password' => 'salah'])
                ->assertSessionHasErrors('email');
        }

        $this->from('/')->withHeaders(['X-Inertia' => 'true'])
            ->post('/login', ['email' => $user->email, 'password' => 'salah'])
            ->assertRedirect('/')
            ->assertSessionHasErrors(['email' => 'Too Many Attempts.']);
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
}

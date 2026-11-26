<?php

namespace Tests\Feature;

use App\Models\Role;
use App\Models\Unit;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class SessionLoginTest extends TestCase
{
    use RefreshDatabase;

    private function user(): User
    {
        $role = Role::create(['slug' => 'peminjam', 'name' => 'Peminjam']);
        $unit = Unit::create(['code' => 'FSM', 'name' => 'FSM', 'category' => 'FAKULTAS']);

        return User::factory()->create([
            'password' => 'password',
            'role_id' => $role->id,
            'unit_id' => $unit->id,
            'is_profile_completed' => true,
        ]);
    }

    public function test_login_web_memasang_session_dan_redirect_ke_home_role(): void
    {
        config(['auth.local_login' => 'all']);
        $user = $this->user();

        $this->post('/login', ['email' => $user->email, 'password' => 'password'])
            ->assertRedirect('/peminjam');

        $this->app['auth']->forgetGuards();
        $this->assertAuthenticatedAs($user);
    }

    public function test_login_web_mati_saat_local_login_off(): void
    {
        config(['auth.local_login' => 'off']);
        $user = $this->user();

        $this->post('/login', ['email' => $user->email, 'password' => 'password'])
            ->assertForbidden();
    }

    public function test_login_web_mode_admin_hanya_menerima_admin(): void
    {
        config(['auth.local_login' => 'admin']);

        $peminjam = $this->user();
        $this->postJson('/login', ['email' => $peminjam->email, 'password' => 'password'])
            ->assertStatus(422)
            ->assertJsonPath('errors.email.0', trans('auth.failed'));

        // Akun yang tidak ada harus menghasilkan pesan identik, supaya
        // keberadaan akun non-admin tidak bisa ditebak dari respons.
        $this->postJson('/login', ['email' => 'tidak-ada@example.test', 'password' => 'password'])
            ->assertStatus(422)
            ->assertJsonPath('errors.email.0', trans('auth.failed'));

        $this->app['auth']->forgetGuards();
        $this->assertGuest();

        $role = Role::create(['slug' => 'admin', 'name' => 'Admin']);
        $admin = User::factory()->create([
            'password' => 'password',
            'role_id' => $role->id,
            'unit_id' => Unit::where('code', 'FSM')->value('id'),
            'is_profile_completed' => true,
        ]);

        $this->post('/login', ['email' => $admin->email, 'password' => 'password'])
            ->assertRedirect('/admin');

        $this->app['auth']->forgetGuards();
        $this->assertAuthenticatedAs($admin);
    }

    public function test_logout_web_menginvalidasi_session(): void
    {
        config(['auth.local_login' => 'all']);
        $user = $this->user();

        // Login lewat request nyata supaya guard menyimpan state di session,
        // bukan hanya user in-memory seperti actingAs().
        $this->post('/login', ['email' => $user->email, 'password' => 'password'])
            ->assertRedirect('/peminjam');

        $this->app['auth']->forgetGuards();
        $this->assertAuthenticatedAs($user);

        $this->post('/logout')->assertRedirect('/');

        $this->app['auth']->forgetGuards();

        $this->assertGuest();
    }
}

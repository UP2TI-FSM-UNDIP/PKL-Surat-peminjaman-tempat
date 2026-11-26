<?php

namespace Tests\Feature;

use App\Models\Role;
use App\Models\Unit;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Route;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class ErrorPageTest extends TestCase
{
    use RefreshDatabase;

    public function test_403_web_dirender_sebagai_halaman_inertia(): void
    {
        Route::middleware(['web', 'auth', 'role:admin'])->get('/__probe/403', fn () => 'ok');

        $role = Role::create(['slug' => 'peminjam', 'name' => 'Peminjam']);
        $unit = Unit::create(['code' => 'FSM', 'name' => 'FSM', 'category' => 'FAKULTAS']);
        $user = User::factory()->create(['role_id' => $role->id, 'unit_id' => $unit->id]);

        $this->actingAs($user)->get('/__probe/403')
            ->assertForbidden()
            ->assertInertia(fn (Assert $page) => $page
                ->component('error')
                ->where('status', 403)
                // Share dari HandleInertiaRequests tetap utuh setelah
                // handler exception menambahkan share miliknya.
                ->where('auth.user.email', $user->email)
                ->where('app.basePath', '')
                ->has('navigation'));
    }

    public function test_404_web_dirender_sebagai_halaman_inertia(): void
    {
        $this->get('/halaman-tidak-ada')
            ->assertNotFound()
            ->assertInertia(fn (Assert $page) => $page
                ->component('error')
                ->where('status', 404)
                // Route yang tidak terdaftar tidak melewati middleware web,
                // jadi shared props ini harus diisi oleh handler exception.
                ->where('app.basePath', '')
                ->where('app.devLogin', false)
                ->whereNull('auth'));
    }

    public function test_419_web_dirender_sebagai_halaman_inertia(): void
    {
        Route::middleware('web')->get('/__probe/419', function () {
            throw new \Illuminate\Session\TokenMismatchException;
        });

        $this->get('/__probe/419')
            ->assertStatus(419)
            ->assertInertia(fn (Assert $page) => $page
                ->component('error')
                ->where('status', 419));
    }

    public function test_500_web_dirender_sebagai_halaman_inertia(): void
    {
        Route::middleware('web')->get('/__probe/500', function () {
            throw new \RuntimeException('boom');
        });

        $this->get('/__probe/500')
            ->assertStatus(500)
            ->assertInertia(fn (Assert $page) => $page
                ->component('error')
                ->where('status', 500));
    }

    public function test_404_api_tetap_json(): void
    {
        $this->getJson('/api/tidak-ada')
            ->assertNotFound()
            ->assertHeader('Content-Type', 'application/json');

        // Browser biasa yang membuka path api/* juga harus tetap menerima JSON,
        // bukan halaman error Inertia.
        $this->get('/api/tidak-ada')
            ->assertNotFound()
            ->assertHeader('Content-Type', 'application/json');
    }

    public function test_404_inertia_xhr_mengembalikan_json_halaman_error(): void
    {
        $this->get('/halaman-tidak-ada', ['X-Inertia' => 'true'])
            ->assertNotFound()
            ->assertHeader('X-Inertia', 'true')
            ->assertJsonPath('component', 'error')
            ->assertJsonPath('props.status', 404)
            ->assertJsonPath('props.app.basePath', '');
    }
}

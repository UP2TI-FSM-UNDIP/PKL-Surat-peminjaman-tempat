<?php

namespace Tests\Feature;

use App\Models\Role;
use App\Models\Unit;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Foundation\Vite;
use Illuminate\Support\Facades\Route;
use Illuminate\Testing\TestResponse;
use Inertia\Testing\AssertableInertia as Assert;
use PHPUnit\Framework\AssertionFailedError;
use Tests\TestCase;

class ErrorPageTest extends TestCase
{
    use RefreshDatabase;

    public function test_403_web_dirender_sebagai_halaman_inertia(): void
    {
        // Aksi (bukan navigasi GET) dari role salah tetap 403.
        Route::middleware(['web', 'auth', 'role:admin'])->post('/__probe/403', fn () => 'ok');

        $role = Role::create(['slug' => 'peminjam', 'name' => 'Peminjam']);
        $unit = Unit::create(['code' => 'FSM', 'name' => 'FSM', 'category' => 'FAKULTAS']);
        $user = User::factory()->create(['role_id' => $role->id, 'unit_id' => $unit->id]);

        $this->actingAs($user)->post('/__probe/403')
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
            ->assertHeader('Vary', 'X-Inertia')
            ->assertInertia(fn (Assert $page) => $page
                ->component('error')
                ->where('status', 404)
                // Route yang tidak terdaftar tidak melewati middleware web,
                // jadi shared props ini harus diisi oleh handler exception.
                ->where('app.basePath', '')
                ->where('app.devLogin', false)
                ->where('auth.user', null));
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

    public function test_500_web_dirender_sebagai_halaman_inertia_saat_debug_mati(): void
    {
        Route::middleware('web')->get('/__probe/500', function () {
            throw new \RuntimeException('boom');
        });

        config(['app.debug' => false]);

        $this->get('/__probe/500')
            ->assertStatus(500)
            ->assertHeader('Vary', 'X-Inertia')
            ->assertInertia(fn (Assert $page) => $page
                ->component('error')
                ->where('status', 500));
    }

    public function test_500_web_saat_debug_hidup_tetap_memakai_halaman_trace_framework(): void
    {
        Route::middleware('web')->get('/__probe/500-debug', function () {
            throw new \RuntimeException('boom');
        });

        config(['app.debug' => true]);

        $response = $this->get('/__probe/500-debug');

        $response->assertStatus(500);
        $this->assertNotInertiaResponse($response);
    }

    public function test_status_di_luar_daftar_tidak_dirender_sebagai_halaman_inertia(): void
    {
        Route::middleware('web')->get('/__probe/418', fn () => abort(418));

        $response = $this->get('/__probe/418');

        $response->assertStatus(418);
        $this->assertNotInertiaResponse($response);
    }

    public function test_render_error_yang_gagal_mengembalikan_respons_framework(): void
    {
        // Meniru deploy tanpa `public/build`: render halaman error melempar,
        // jadi handler harus mengembalikan respons framework apa adanya.
        $this->app->bind(Vite::class, fn () => new class extends Vite
        {
            public function __invoke($entrypoints, $buildDirectory = null)
            {
                throw new \RuntimeException('Vite manifest not found');
            }
        });

        $this->get('/halaman-tidak-ada')->assertNotFound();
    }

    /**
     * Respons non-Inertia gagal diurai AssertableInertia; itulah yang diuji,
     * bukan sekadar isi string body (halaman trace memuat source test).
     */
    private function assertNotInertiaResponse(TestResponse $response): void
    {
        $isInertia = true;

        try {
            Assert::fromTestResponse($response);
        } catch (AssertionFailedError) {
            $isInertia = false;
        }

        $this->assertFalse($isInertia, 'Respons ini tidak boleh dirender sebagai halaman Inertia.');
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

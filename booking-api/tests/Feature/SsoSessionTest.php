<?php

namespace Tests\Feature;

use App\Models\User;
use Database\Seeders\RoleSeeder;
use Database\Seeders\UnitSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class SsoSessionTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed([RoleSeeder::class, UnitSeeder::class]);
    }

    private function fakeSso(string $email = 'dosen@undip.ac.id'): void
    {
        Http::fake([
            '*/users/me' => Http::response([
                'data' => ['username' => $email, 'name' => 'Dosen Uji', 'role' => 'dosen'],
            ]),
        ]);
    }

    public function test_flow_a_menukar_code_menjadi_session(): void
    {
        $this->fakeSso();

        $response = $this->withHeader('Authorization', 'token-uji')->getJson('/auth/sso')->assertOk();
        $callback = $response->json('callback_url');

        $this->assertStringStartsWith('/redirect?code=', $callback);

        $this->get('/auth/sso'.$callback)->assertRedirect('/peminjam');
        $this->app['auth']->forgetGuards();
        $this->assertAuthenticated();

        // Kode sekali pakai: pemakaian kedua ditolak, tetapi session yang sudah
        // ada TIDAK dihancurkan (logout paksa pada kode invalid = logout-CSRF).
        $this->get('/auth/sso'.$callback)->assertRedirect('/');
        $this->app['auth']->forgetGuards();
        $this->assertAuthenticated();
        $this->assertFalse(Cache::has('sso:exchange:'.explode('code=', $callback)[1]));
    }

    public function test_flow_b_redirect_langsung_juga_menukar_code(): void
    {
        $this->fakeSso();

        $callback = $this->withHeader('Authorization', 'token-uji')
            ->getJson('/auth/sso')->json('callback_url');

        $code = explode('code=', $callback)[1];

        $this->get('/redirect?code='.$code)->assertRedirect('/peminjam');
        $this->assertAuthenticated();
    }

    public function test_code_kedaluwarsa_ditolak(): void
    {
        $this->get('/redirect?code=tidak-ada')
            ->assertRedirect('/')
            ->assertSessionHas('error');
        $this->assertGuest();
    }

    public function test_kegagalan_sso_menaruh_flash_error_di_landing(): void
    {
        $this->get('/redirect?code=tidak-ada')
            ->assertRedirect('/')
            ->assertSessionHas('error');

        $this->get('/')->assertOk()->assertInertia(
            fn (Assert $page) => $page->component('landing')->where('flash.error', 'Kode login SSO tidak valid atau sudah dipakai.')
        );
    }

    public function test_exchange_tidak_memakai_guest_middleware(): void
    {
        $this->fakeSso('mhs@student.undip.ac.id');

        $callback = $this->withHeader('Authorization', 'token-uji')
            ->getJson('/auth/sso')->json('callback_url');
        $code = explode('code=', $callback)[1];

        $user = User::where('email', 'mhs@student.undip.ac.id')->firstOrFail();
        $this->actingAs($user)->get($callback)->assertRedirect('/peminjam');

        $this->assertFalse(Cache::has('sso:exchange:'.$code));
    }
}

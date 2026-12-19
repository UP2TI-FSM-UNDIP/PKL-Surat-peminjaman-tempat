<?php

namespace Tests\Feature;

use Database\Seeders\RoleSeeder;
use Database\Seeders\UnitSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class SsoConfigTest extends TestCase
{
    use RefreshDatabase;

    public function test_callback_url_berbentuk_relatif_dan_membawa_code(): void
    {
        $this->seed([RoleSeeder::class, UnitSeeder::class]);

        Http::fake([
            'https://sso.test/users/me' => Http::response([
                'data' => ['username' => 'dosen@undip.ac.id', 'name' => 'Dosen Uji', 'role' => 'dosen'],
            ]),
        ]);
        config(['services.sso.api_url' => 'https://sso.test']);

        $callback = $this->withHeader('Authorization', 'Bearer token-uji')
            ->getJson('/auth/sso')
            ->assertOk()
            ->json('callback_url');

        $this->assertStringStartsWith('/redirect?code=', $callback);
    }

    public function test_authenticate_memakai_sso_api_url_dari_config(): void
    {
        $this->seed([RoleSeeder::class, UnitSeeder::class]);
        config(['services.sso.api_url' => 'https://sso.test']);

        Http::fake([
            'https://sso.test/users/me' => Http::response([
                'data' => [
                    'username' => 'dosen@undip.ac.id',
                    'name' => 'Dosen Uji',
                    'role' => 'dosen',
                ],
            ]),
        ]);

        $this->withHeader('Authorization', 'Bearer token-uji')
            ->getJson('/auth/sso')
            ->assertOk();

        Http::assertSent(fn ($request) => $request->url() === 'https://sso.test/users/me');
    }
}

<?php

namespace Tests\Feature;

use Illuminate\Support\Facades\Route;
use Tests\TestCase;

class RouteCacheTest extends TestCase
{
    public function test_tidak_ada_nama_route_duplikat(): void
    {
        $duplicates = collect(Route::getRoutes())
            ->map(fn ($route) => $route->getName())
            ->filter()
            ->duplicates()
            ->values();

        $this->assertCount(0, $duplicates, 'Nama route duplikat: '.$duplicates->implode(', '));
    }

    public function test_login_web_dan_api_tersedia_dengan_nama_berbeda(): void
    {
        $this->assertTrue(Route::has('login.web'));
        $this->assertTrue(Route::has('logout.web'));

        $payload = ['email' => 'tidak-ada@example.test', 'password' => 'password'];

        $this->postJson('/login', $payload)->assertStatus(403);
        $this->postJson('/api/login', $payload)->assertStatus(403);
    }
}

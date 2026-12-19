<?php

namespace Tests\Feature;

use App\Models\Role;
use App\Models\Unit;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Route;
use Inertia\Inertia;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class SharedPropsTest extends TestCase
{
    use RefreshDatabase;

    private function makeUser(?string $slug): User
    {
        $role = $slug ? Role::create(['slug' => $slug, 'name' => $slug]) : null;
        $unit = Unit::create(['code' => 'FSM', 'name' => 'FSM', 'category' => 'FAKULTAS']);

        return User::factory()->create([
            'role_id' => $role?->id,
            'unit_id' => $unit->id,
            'is_profile_completed' => true,
        ]);
    }

    public function test_shared_props_berisi_user_navigation_base_path_dan_asset_base(): void
    {
        Route::middleware('web')->get('/__probe/props', fn () => Inertia::render('menunggu-role'));

        $user = $this->makeUser('admin');

        $this->actingAs($user)->get('/__probe/props')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('auth.user.email', $user->email)
                ->where('auth.user.role.slug', 'admin')
                ->where('navigation.0.items.0.url', '/admin')
                ->where('app.assetBase', asset(''))
                ->where('app.basePath', '')
                ->where('app.devLogin', false));
    }

    public function test_pending_role_boleh_membuka_halaman_menunggu_role(): void
    {
        $this->actingAs($this->makeUser(null))
            ->get('/menunggu-role')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page->component('menunggu-role'));
    }

    public function test_user_dengan_role_diarahkan_dari_halaman_menunggu_role(): void
    {
        $this->actingAs($this->makeUser('admin'))
            ->get('/menunggu-role')
            ->assertRedirect('/admin');
    }
}

<?php

namespace Tests\Feature;

use App\Models\Role;
use App\Models\Unit;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class FlashToastIdTest extends TestCase
{
    use RefreshDatabase;

    private function flashOf(User $user, array $session): array
    {
        return $this->actingAs($user)->withSession($session)->get('/peminjam')
            ->assertOk()
            ->viewData('page')['props']['flash'];
    }

    public function test_flash_identik_berturut_turut_mendapat_id_berbeda(): void
    {
        $role = Role::firstOrCreate(['slug' => 'peminjam'], ['name' => 'Peminjam']);
        $unit = Unit::firstOrCreate(['code' => 'FSM'], ['name' => 'FSM', 'category' => 'FAKULTAS']);
        $user = User::factory()->create(['role_id' => $role->id, 'unit_id' => $unit->id, 'is_profile_completed' => true]);

        $this->assertNull($this->flashOf($user, [])['id']);

        $first = $this->flashOf($user, ['success' => 'Proposal disimpan.']);
        $second = $this->flashOf($user, ['success' => 'Proposal disimpan.']);

        $this->assertSame('Proposal disimpan.', $second['success']);
        $this->assertNotNull($first['id']);
        $this->assertNotSame($first['id'], $second['id']);
    }
}

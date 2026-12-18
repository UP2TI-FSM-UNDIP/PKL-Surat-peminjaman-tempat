<?php

namespace Tests\Feature;

use App\Models\Role;
use Database\Seeders\RoleSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class RoleSchemaTest extends TestCase
{
    use RefreshDatabase;

    public function test_role_seeder_only_creates_seven_roles(): void
    {
        $this->seed(RoleSeeder::class);

        $this->assertSame(7, Role::count());
        $this->assertDatabaseHas('roles', ['slug' => 'peminjam']);
        $this->assertDatabaseHas('roles', ['slug' => 'dosen']);
        $this->assertDatabaseHas('roles', ['slug' => 'staff-akademik']);
        $this->assertDatabaseHas('roles', ['slug' => 'spv-akademik']);
        $this->assertDatabaseHas('roles', ['slug' => 'wadek1']);
        $this->assertDatabaseMissing('roles', ['slug' => 'wadek2']);
        $this->assertDatabaseMissing('roles', ['slug' => 'manajer-tata-usaha']);
        $this->assertDatabaseMissing('roles', ['slug' => 'sekretaris']);
        $this->assertDatabaseMissing('roles', ['slug' => 'menunggu-penetapan']);
    }

    public function test_role_seeder_removes_existing_legacy_roles(): void
    {
        Role::create(['name' => 'Sekretaris', 'slug' => 'sekretaris']);
        Role::create(['name' => 'Ketua Ormawa', 'slug' => 'ketua-ormawa']);

        $this->seed(RoleSeeder::class);

        $this->assertSame(7, Role::count());
        $this->assertDatabaseMissing('roles', ['slug' => 'sekretaris']);
        $this->assertDatabaseMissing('roles', ['slug' => 'ketua-ormawa']);
    }
}

<?php

namespace Database\Seeders;

use App\Models\Role;
use Illuminate\Database\Seeder;

class RoleSeeder extends Seeder
{
    /** Role dari alur lama yang tidak boleh tersisa di database. */
    private const LEGACY_SLUGS = [
        'manajer-tata-usaha',
        'wadek2',
        'kemahasiswaan',
        'sumber-daya',
        'ketua-departemen',
        'dosen-pendamping',
        'ketua-ormawa',
        'senat',
        'sekretaris',
        'menunggu-penetapan',
    ];

    public function run(): void
    {
        $roles = [
            ['name' => 'Admin', 'slug' => 'admin'],
            ['name' => 'Staff Akademik', 'slug' => 'staff-akademik'],
            ['name' => 'Supervisor Akademik', 'slug' => 'spv-akademik'],
            ['name' => 'Wakil Dekan 1', 'slug' => 'wadek1'],
            ['name' => 'Supervisor Sumberdaya', 'slug' => 'spv-sumberdaya'],
            ['name' => 'Mahasiswa', 'slug' => 'peminjam'],
            ['name' => 'Dosen', 'slug' => 'dosen'],
        ];

        foreach ($roles as $role) {
            Role::updateOrCreate(['slug' => $role['slug']], $role);
        }

        // User yang masih memakai role legacy menjadi tanpa role (pending),
        // sesuai kontrak clean cut: tidak ada role lama di database.
        Role::whereIn('slug', self::LEGACY_SLUGS)->delete();

        $this->command?->info('Role seeder: 7 role bisnis, role legacy dibersihkan.');
    }
}

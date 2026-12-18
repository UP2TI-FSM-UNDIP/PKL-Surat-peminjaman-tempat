<?php

namespace Tests\Feature;

use App\Models\User;
use App\Models\UserDirectory;
use Database\Seeders\RoleSeeder;
use Database\Seeders\UnitSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class UserDirectoryTest extends TestCase
{
    use RefreshDatabase;

    /** Payload /users/me yang dikembalikan SSO palsu pada login berikutnya. */
    private array $ssoPayload = [];

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed([RoleSeeder::class, UnitSeeder::class]);
        // Satu fake saja; isinya dibaca saat request sehingga bisa berganti antar-login.
        Http::fake(['*/users/me' => fn () => Http::response(['data' => $this->ssoPayload])]);
    }

    private function ssoLogin(string $email, string $name = 'Nama SSO', string $role = 'dosen'): User
    {
        $this->ssoPayload = ['username' => $email, 'name' => $name, 'role' => $role];

        $this->withHeader('Authorization', 'token')->getJson('/auth/sso')->assertOk();

        return User::where('email', $email)->firstOrFail();
    }

    private function directory(string $email, string $nip): void
    {
        UserDirectory::create(['email' => $email, 'nim_nip' => $nip, 'name' => 'Nama Survei', 'source' => 'survey']);
    }

    public function test_login_sso_melengkapi_profil_dari_direktori(): void
    {
        $this->directory('dosen.a@lecturer.undip.ac.id', '198001012005011001');

        $user = $this->ssoLogin('Dosen.A@lecturer.undip.ac.id', 'Dosen A');

        $this->assertSame('198001012005011001', $user->nim_nip);
        $this->assertTrue((bool) $user->is_profile_completed);
        $this->assertSame('Dosen A', $user->name, 'nama tetap mengikuti SSO');

        $this->actingAs($user)
            ->get('/peminjam')
            ->assertOk()
            ->assertInertia(fn (\Inertia\Testing\AssertableInertia $page) => $page
                ->where('auth.user.nim_nip', '198001012005011001'));
    }

    public function test_login_sso_tanpa_data_direktori_tetap_diminta_melengkapi(): void
    {
        $user = $this->ssoLogin('baru@students.undip.ac.id', 'Mahasiswa', 'mahasiswa');

        $this->assertNull($user->nim_nip);
        $this->assertFalse((bool) $user->is_profile_completed);
    }

    public function test_nip_yang_sudah_dipakai_akun_lain_tidak_direbut(): void
    {
        $other = $this->ssoLogin('lain@lecturer.undip.ac.id');
        $other->update(['nim_nip' => '198001012005011001', 'is_profile_completed' => true]);
        $this->directory('dosen.b@lecturer.undip.ac.id', '198001012005011001');

        $user = $this->ssoLogin('dosen.b@lecturer.undip.ac.id');

        $this->assertNull($user->nim_nip);
        $this->assertFalse((bool) $user->is_profile_completed);
    }

    public function test_unit_dan_role_tidak_diubah(): void
    {
        $this->directory('staf@staff.undip.ac.id', 'H.7.199001012020011001');

        $user = $this->ssoLogin('staf@staff.undip.ac.id', 'Staf', 'staff');

        $this->assertSame('H.7.199001012020011001', $user->nim_nip);
        $this->assertNull($user->role_id, 'staff tetap menunggu penetapan role oleh admin');
    }

    public function test_import_csv_sinkron_dan_backfill_user_lama(): void
    {
        $user = $this->ssoLogin('dosen.c@lecturer.undip.ac.id');
        $this->assertFalse((bool) $user->is_profile_completed);
        $this->directory('lama@lecturer.undip.ac.id', '197001012000011001');

        $csv = tempnam(sys_get_temp_dir(), 'dir');
        file_put_contents($csv, "email,nim_nip,name,user_type,unit_code\n"
            . "DOSEN.C@lecturer.undip.ac.id,198501012010011001,Dosen C,DOSEN,PS-INFOR\n"
            . "bukan-email,123,X,DOSEN,\n"
            . "kosong@lecturer.undip.ac.id,,Y,DOSEN,\n");

        $this->artisan('directory:import', ['file' => $csv])->assertSuccessful();
        unlink($csv);

        $this->assertDatabaseHas('user_directory', ['email' => 'dosen.c@lecturer.undip.ac.id', 'nim_nip' => '198501012010011001']);
        $this->assertDatabaseMissing('user_directory', ['email' => 'lama@lecturer.undip.ac.id']);
        $this->assertSame(1, UserDirectory::count());

        $user->refresh();
        $this->assertSame('198501012010011001', $user->nim_nip);
        $this->assertTrue((bool) $user->is_profile_completed);
    }

    public function test_import_dry_run_tidak_menulis(): void
    {
        $csv = tempnam(sys_get_temp_dir(), 'dir');
        file_put_contents($csv, "email,nim_nip\na@lecturer.undip.ac.id,198001012005011001\n");

        $this->artisan('directory:import', ['file' => $csv, '--dry-run' => true])->assertSuccessful();
        unlink($csv);

        $this->assertSame(0, UserDirectory::count());
    }
}

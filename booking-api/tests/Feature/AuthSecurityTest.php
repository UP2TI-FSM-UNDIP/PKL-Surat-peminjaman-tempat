<?php

namespace Tests\Feature;

use App\Models\Role;
use App\Models\Unit;
use App\Models\User;
use App\Support\RoleHome;
use Database\Seeders\RoleSeeder;
use Database\Seeders\UnitSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class AuthSecurityTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed([RoleSeeder::class, UnitSeeder::class]);
    }

    private function role(string $slug): int
    {
        return Role::where('slug', $slug)->value('id');
    }

    private function unit(string $code = 'FSM'): int
    {
        return Unit::where('code', $code)->value('id');
    }

    private function makeUser(string $email, ?string $roleSlug = null, string $unitCode = 'FSM'): User
    {
        return User::factory()->create([
            'email' => $email,
            'password' => bcrypt('password'),
            'role_id' => $roleSlug ? $this->role($roleSlug) : null,
            'unit_id' => $this->unit($unitCode),
            'is_profile_completed' => true,
        ]);
    }

    /** @var array<string, mixed> */
    private array $ssoPayload = [];
    private bool $ssoFaked = false;

    private function fakeSso(string $username, string $ssoRole): void
    {
        $this->ssoPayload = ['username' => $username, 'name' => 'Pengguna SSO', 'role' => $ssoRole];

        if (!$this->ssoFaked) {
            Http::fake(['*/users/me' => fn () => Http::response(['data' => $this->ssoPayload])]);
            $this->ssoFaked = true;
        }
    }

    public function test_register_publik_ditutup(): void
    {
        $before = User::count();

        $this->postJson('/api/register', [
            'name' => 'Penyusup', 'email' => 'penyusup@example.test',
            'password' => 'Password123!', 'password_confirmation' => 'Password123!',
            'role_id' => $this->role('admin'), 'unit_id' => $this->unit(),
        ])->assertNotFound();

        $this->assertSame($before, User::count());
    }

    public function test_login_lokal_mati_secara_default(): void
    {
        config(['auth.local_login' => 'off']);
        $this->makeUser('admin@fsm.undip.ac.id', 'admin');

        // Halaman error Inertia hanya membawa status (bootstrap/app.php), jadi pesan
        // 403 tidak diasertasi. Yang diuji: status 403 dan tidak ada sesi terbentuk.
        $this->post('/login', ['email' => 'admin@fsm.undip.ac.id', 'password' => 'password'])
            ->assertForbidden();

        $this->assertGuest('web');
    }

    public function test_mode_admin_hanya_menerima_akun_admin(): void
    {
        config(['auth.local_login' => 'admin']);
        $this->makeUser('admin@fsm.undip.ac.id', 'admin');
        $this->makeUser('mahasiswa@student.undip.ac.id', 'peminjam');

        $this->post('/login', ['email' => 'mahasiswa@student.undip.ac.id', 'password' => 'password'])
            ->assertSessionHasErrors(['email' => trans('auth.failed')]);

        $this->app['auth']->forgetGuards();
        $this->assertGuest('web');

        $this->post('/login', ['email' => 'admin@fsm.undip.ac.id', 'password' => 'password'])
            ->assertRedirect(RoleHome::path('admin'));

        $this->app['auth']->forgetGuards();
        $this->assertAuthenticated('web');
    }

    public function test_update_profil_tidak_bisa_mengubah_nama_role_atau_unit(): void
    {
        $user = $this->makeUser('mahasiswa@student.undip.ac.id', 'peminjam');
        $originalUnit = $user->unit_id;
        $originalName = $user->name;
        $this->actingAs($user);

        $this->from('/peminjam')
            ->patch('/profile', [
                'name' => 'Nama Baru',
                'nim_nip' => '24060199990001',
                'role_id' => $this->role('admin'),
                'unit_id' => $this->unit('HMIF'),
            ])
            ->assertRedirect('/peminjam')
            ->assertSessionHas('success', 'Profil berhasil dilengkapi.');

        $user->refresh();
        $this->assertSame('peminjam', $user->role?->slug, 'role_id dari client harus diabaikan');
        $this->assertSame($originalUnit, $user->unit_id, 'unit_id dari client harus diabaikan');
        $this->assertSame($originalName, $user->name, 'nama dari client harus diabaikan (mengikuti SSO)');
        $this->assertSame('24060199990001', $user->nim_nip);
        $this->assertTrue((bool) $user->is_profile_completed);
    }

    public function test_sso_mapping_uses_six_role_model(): void
    {
        $cases = [
            'mahasiswa' => 'peminjam',
            'dosen' => 'dosen',
            'staff' => null,
            'superadmin' => 'admin',
            'admin' => 'admin',
        ];

        foreach ($cases as $ssoRole => $expected) {
            $email = "sso-{$ssoRole}@undip.ac.id";
            $this->fakeSso($email, $ssoRole);

            $this->withHeaders(['Authorization' => 'jwt-palsu'])->getJson('/auth/sso')->assertOk();

            $user = User::where('email', $email)->firstOrFail();
            $this->assertSame($expected, $user->role?->slug, "SSO role {$ssoRole}");
            $this->assertSame('FAKULTAS', $user->unit->category);
            $this->assertFalse((bool) $user->is_profile_completed);
        }
    }

    public function test_akun_tanpa_role_tidak_punya_akses_fitur(): void
    {
        $user = $this->makeUser('pending@student.undip.ac.id', null);
        $this->actingAs($user);

        // Modal Lengkapi Profil hanya memakai nama dan NIM/NIP (unit ditetapkan admin),
        // jadi daftar unit tidak perlu dijangkau akun tanpa role.
        $this->get('/menunggu-role')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page->component('menunggu-role'));

        $this->from('/menunggu-role')
            ->patch('/profile', [
                'name' => 'Akun Baru SSO',
                'nim_nip' => '24060199990003',
            ])
            ->assertRedirect('/menunggu-role')
            ->assertSessionHas('success', 'Profil berhasil dilengkapi.');

        $user->refresh();
        $this->assertSame('24060199990003', $user->nim_nip, 'Data profil tersimpan');
        $this->assertNull($user->role_id, 'Melengkapi profil tidak mengubah role');

        foreach (['/peminjam', '/peminjam/pinjam', '/admin/rooms', '/admin/users', '/admin/workflows'] as $url) {
            $this->get($url)->assertRedirect('/menunggu-role');
        }
        $this->getJson('/booking-rules')->assertForbidden();
        $this->post('/peminjam/pinjam')->assertForbidden();

        $user->forceFill(['role_id' => $this->role('peminjam')])->save();
        $this->actingAs($user->fresh())->get('/peminjam')->assertOk();
    }

    public function test_tamu_diarahkan_ke_landing_dari_halaman_peminjam(): void
    {
        $this->get('/peminjam')->assertRedirect('/');
    }

    public function test_sso_admin_menaikkan_akun_lama_tapi_tidak_menurunkan(): void
    {
        $user = $this->makeUser('mahasiswa@student.undip.ac.id', 'peminjam');

        Http::fake([
            '*/users/me' => Http::response([
                'data' => ['username' => $user->email, 'name' => $user->name, 'role' => 'superadmin'],
            ]),
        ]);
        $this->withHeaders(['Authorization' => 'jwt-palsu'])->getJson('/auth/sso')->assertOk();
        $this->assertSame('admin', $user->fresh()->role?->slug);

        Http::fake([
            '*/users/me' => Http::response([
                'data' => ['username' => $user->email, 'name' => $user->name, 'role' => 'mahasiswa'],
            ]),
        ]);
        $this->withHeaders(['Authorization' => 'jwt-palsu'])->getJson('/auth/sso')->assertOk();
        $this->assertSame('admin', $user->fresh()->role?->slug);
    }

    public function test_redirect_sso_tanpa_code_kembali_ke_landing(): void
    {
        $this->get('/auth/sso/redirect')
            ->assertRedirect('/')
            ->assertSessionHas('error');
    }
}

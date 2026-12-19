<?php

namespace Tests\Feature;

use App\Models\Room;
use Database\Seeders\BookingPolicySeeder;
use Database\Seeders\WorkflowSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\Feature\Concerns\CreatesReservationFixtures;
use Tests\TestCase;

class AdminRoomPagesTest extends TestCase
{
    use RefreshDatabase, CreatesReservationFixtures;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed([BookingPolicySeeder::class, WorkflowSeeder::class]);
        Storage::fake('private');
    }

    private function room(array $attributes = []): Room
    {
        return Room::create(array_merge(['name' => 'Ruang Uji', 'code' => 'RUJI', 'status' => 'ACTIVE'], $attributes));
    }

    public function test_role_pengelola_membuka_manajemen_ruang(): void
    {
        $this->room();

        foreach (['admin', 'staff-akademik', 'spv-akademik', 'wadek1', 'spv-sumberdaya'] as $slug) {
            $this->actingAs($this->userWithRole($slug))
                ->get('/admin/rooms')
                ->assertOk()
                ->assertInertia(fn (Assert $page) => $page
                    ->component('admin/rooms/index')
                    ->has('rooms', 1)
                    ->where('rooms.0.code', 'RUJI')
                    ->missing('upcoming'));
        }
    }

    public function test_peminjam_dan_dosen_ditolak(): void
    {
        $room = $this->room();

        foreach (['peminjam', 'dosen'] as $slug) {
            $user = $this->userWithRole($slug);
            $this->actingAs($user)->get('/admin/rooms')->assertRedirect('/peminjam');
            $this->actingAs($user)->post('/admin/rooms', ['name' => 'X', 'code' => 'X'])->assertForbidden();
            $this->actingAs($user)->delete("/admin/rooms/{$room->id}")->assertForbidden();
        }
    }

    public function test_approver_tidak_mewarisi_halaman_admin_lain(): void
    {
        $this->actingAs($this->userWithRole('wadek1'))->get('/admin/peminjaman')->assertRedirect('/peminjam');
    }

    public function test_partial_reload_upcoming_menghitung_booking_mendatang(): void
    {
        $document = $this->makeDraftReservation();
        $booking = $document->roomBookings()->first();
        $booking->update(['booking_date' => now('Asia/Jakarta')->addDays(2)->toDateString()]);

        $admin = $this->userWithRole('admin');
        $version = $this->actingAs($admin)->get('/admin/rooms')->viewData('page')['version'];

        $this->actingAs($admin)
            ->get("/admin/rooms?room={$booking->room_id}", [
                'X-Inertia' => 'true',
                'X-Inertia-Version' => (string) $version,
                'X-Inertia-Partial-Component' => 'admin/rooms/index',
                'X-Inertia-Partial-Data' => 'upcoming',
            ])
            ->assertOk()
            ->assertJsonPath('props.upcoming', 1);
    }

    public function test_tambah_ruang_dengan_foto(): void
    {
        $this->actingAs($this->userWithRole('spv-sumberdaya'))
            ->from('/admin/rooms')
            ->post('/admin/rooms', [
                'name' => 'Ruang Baru',
                'code' => 'RB-01',
                'capacity' => 30,
                'status' => 'ACTIVE',
                'facilities' => ['AC', 'Proyektor'],
                'is_bookable_weekday' => '1',
                'adjacent_group' => 'E2E',
                'adjacent_position' => 1,
                'images' => [UploadedFile::fake()->image('ruang.jpg', 100, 100)],
            ])
            ->assertRedirect('/admin/rooms')
            ->assertSessionHasNoErrors();

        $room = Room::where('code', 'RB-01')->firstOrFail();
        $this->assertTrue($room->is_bookable_weekday);
        $this->assertSame(['AC', 'Proyektor'], $room->facilities);
        $this->assertCount(1, $room->images);
        Storage::disk('private')->assertExists($room->images[0]);
    }

    public function test_kode_duplikat_kembali_ke_errors(): void
    {
        $this->room();

        $this->actingAs($this->userWithRole('admin'))
            ->from('/admin/rooms')
            ->post('/admin/rooms', ['name' => 'Lain', 'code' => 'RUJI'])
            ->assertRedirect('/admin/rooms')
            ->assertSessionHasErrors('code');
    }

    public function test_ubah_dan_hapus_ruang(): void
    {
        $room = $this->room();
        $admin = $this->userWithRole('admin');

        $this->actingAs($admin)
            ->from('/admin/rooms')
            ->put("/admin/rooms/{$room->id}", ['name' => 'Ruang Ganti', 'code' => 'RUJI', 'status' => 'MAINTENANCE', 'is_bookable_weekday' => false])
            ->assertRedirect('/admin/rooms');
        $this->assertSame('MAINTENANCE', $room->fresh()->status);
        $this->assertSame('Ruang Ganti', $room->fresh()->name);

        $this->actingAs($admin)->from('/admin/rooms')->delete("/admin/rooms/{$room->id}")->assertRedirect('/admin/rooms');
        $this->assertSoftDeleted($room);
    }

    public function test_hapus_ruang_dengan_booking_aktif_ditolak_lewat_flash(): void
    {
        $document = $this->makeDraftReservation();
        $roomId = $document->roomBookings()->first()->room_id;

        $this->actingAs($this->userWithRole('admin'))
            ->from('/admin/rooms')
            ->delete("/admin/rooms/{$roomId}")
            ->assertRedirect('/admin/rooms')
            ->assertSessionHas('error', 'Tidak dapat menghapus ruangan yang masih memiliki booking aktif');
        $this->assertDatabaseHas('rooms', ['id' => $roomId]);
    }

    public function test_unggah_dan_hapus_foto(): void
    {
        $room = $this->room();
        $user = $this->userWithRole('spv-akademik');

        $this->actingAs($user)
            ->from('/admin/rooms')
            ->post("/admin/rooms/{$room->id}/images", ['image' => UploadedFile::fake()->image('a.jpg', 50, 50)])
            ->assertRedirect('/admin/rooms');
        $path = $room->fresh()->images[0];
        Storage::disk('private')->assertExists($path);

        $this->actingAs($user)
            ->from('/admin/rooms')
            ->delete("/admin/rooms/{$room->id}/images", ['path' => 'rooms/bukan.jpg'])
            ->assertSessionHas('error', 'Path gambar tidak valid untuk ruangan ini');

        $this->actingAs($user)
            ->from('/admin/rooms')
            ->delete("/admin/rooms/{$room->id}/images", ['path' => $path])
            ->assertRedirect('/admin/rooms');
        $this->assertSame([], $room->fresh()->images);
        Storage::disk('private')->assertMissing($path);
    }
}

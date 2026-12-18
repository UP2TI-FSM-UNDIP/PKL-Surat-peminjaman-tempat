<?php

namespace Tests\Feature;

use App\Models\Role;
use App\Models\Room;
use App\Models\Unit;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Testing\File;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class RoomImageTest extends TestCase
{
    use RefreshDatabase;

    private function userWithRole(string $slug): User
    {
        $role = Role::firstOrCreate(['slug' => $slug], ['name' => $slug]);
        $unit = Unit::firstOrCreate(['code' => 'FSM'], ['name' => 'FSM', 'category' => 'FAKULTAS']);

        return User::factory()->create([
            'role_id' => $role->id,
            'unit_id' => $unit->id,
            'is_profile_completed' => true,
        ]);
    }

    private function room(): Room
    {
        return Room::create([
            'name' => 'Ruang Uji',
            'code' => 'RUJI',
            'status' => 'ACTIVE',
        ]);
    }

    private function failingImage(string $name = 'room.jpg'): File
    {
        $fake = UploadedFile::fake()->image($name, 10, 10);
        $temp = tmpfile();
        fwrite($temp, file_get_contents($fake->getPathname()));

        return new class($name, $temp) extends File {
            public function store($path = '', $options = [])
            {
                return false;
            }
        };
    }

    /**
     * Unggah lewat route web ber-session. Respons berupa redirect, jadi path
     * gambar dibaca dari kolom `images`.
     */
    private function upload(Room $room): \Illuminate\Testing\TestResponse
    {
        return $this->from('/admin/rooms')->post(
            "/admin/rooms/{$room->id}/images",
            ['image' => UploadedFile::fake()->image('room.jpg', 100, 100)],
        );
    }

    private function uploadedPath(Room $room): string
    {
        $images = $room->fresh()->images;
        $this->assertCount(1, $images);

        return $images[0];
    }

    public function test_admin_can_upload_room_image(): void
    {
        Storage::fake('private');
        $room = $this->room();
        $this->actingAs($this->userWithRole('admin'));

        $this->upload($room)->assertRedirect('/admin/rooms')->assertSessionHasNoErrors();

        $path = $this->uploadedPath($room);
        $this->assertNotEmpty($path);
        Storage::disk('private')->assertExists($path);
        $this->assertContains($path, $room->fresh()->images);
    }

    public function test_room_manager_can_upload_room_image(): void
    {
        Storage::fake('private');
        $room = $this->room();
        $this->actingAs($this->userWithRole('spv-sumberdaya'));

        $this->upload($room)->assertRedirect('/admin/rooms');
        $this->assertCount(1, $room->fresh()->images);
    }

    public function test_borrower_cannot_upload_room_image(): void
    {
        Storage::fake('private');
        $room = $this->room();
        $this->actingAs($this->userWithRole('peminjam'));

        $this->upload($room)->assertForbidden();
    }

    public function test_upload_rejects_non_image_file(): void
    {
        Storage::fake('private');
        $room = $this->room();
        $this->actingAs($this->userWithRole('admin'));

        $this->from('/admin/rooms')->post(
            "/admin/rooms/{$room->id}/images",
            ['image' => UploadedFile::fake()->create('dokumen.pdf', 10, 'application/pdf')],
        )->assertRedirect('/admin/rooms')->assertSessionHasErrors('image');
    }

    public function test_image_can_be_served(): void
    {
        Storage::fake('private');
        $room = $this->room();
        $this->actingAs($this->userWithRole('admin'));

        $this->upload($room)->assertRedirect('/admin/rooms');
        $path = $this->uploadedPath($room);

        // Endpoint mesin publik untuk tag <img>; tidak memakai session web.
        $this->get("/api/rooms/{$room->id}/image?path=" . urlencode($path))
            ->assertOk()
            ->assertHeader('Content-Type', 'image/jpeg');
    }

    public function test_unknown_image_path_returns_not_found(): void
    {
        Storage::fake('private');
        $room = $this->room();

        $this->getJson("/api/rooms/{$room->id}/image?path=" . urlencode('rooms/missing.jpg'))
            ->assertNotFound();
    }

    public function test_upload_image_gagal_503_dan_daftar_gambar_tidak_berubah(): void
    {
        Storage::fake('private');
        $room = $this->room();
        $room->update(['images' => ['rooms/lama.jpg']]);
        Sanctum::actingAs($this->userWithRole('admin'));

        $this->post(
            "/api/rooms/{$room->id}/upload-image",
            ['image' => $this->failingImage()],
            ['Accept' => 'application/json'],
        )->assertStatus(503)
            ->assertJsonPath('message', 'Penyimpanan file tidak tersedia, coba lagi.');

        $this->assertSame(['rooms/lama.jpg'], $room->fresh()->images);
    }

    public function test_buat_ruang_dengan_gambar_gagal_503_dan_ruang_tidak_dibuat(): void
    {
        Storage::fake('private');
        Sanctum::actingAs($this->userWithRole('admin'));

        $this->post(
            '/api/rooms',
            [
                'name' => 'Ruang Gagal',
                'code' => 'RGAGAL',
                'images' => [$this->failingImage()],
            ],
            ['Accept' => 'application/json'],
        )->assertStatus(503)
            ->assertJsonPath('message', 'Penyimpanan file tidak tersedia, coba lagi.');

        $this->assertDatabaseMissing('rooms', ['code' => 'RGAGAL']);
    }
}

<?php

namespace Tests\Feature;

use App\Services\DocumentService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Schema;
use Tests\TestCase;

class LegacyRemovedTest extends TestCase
{
    use RefreshDatabase;

    public function test_legacy_classes_tables_and_routes_are_gone(): void
    {
        $this->assertFalse(class_exists(\App\Services\DocumentGenerationService::class));
        $this->assertFalse(class_exists(\App\Services\DocumentTemplateService::class));
        $this->assertFalse(class_exists(\App\Models\Sign::class));
        $this->assertFalse(Schema::hasTable('signs'));
        $this->assertFalse(Schema::hasTable('document_templates'));

        $this->assertInstanceOf(DocumentService::class, app(DocumentService::class));

        $this->getJson('/api/signs')->assertNotFound();
        $this->getJson('/api/document-templates')->assertNotFound();
        $this->postJson('/api/documents/1/generate/executive-summary')->assertNotFound();
    }

    public function test_api_halaman_sudah_dihapus(): void
    {
        $removed = [
            ['GET', '/api/user'], ['PATCH', '/api/user/profile'],
            ['POST', '/api/login'], ['POST', '/api/logout'],
            ['GET', '/api/admin/dashboard/stats'], ['GET', '/api/admin/booking-policy'],
            ['GET', '/api/workflows'], ['GET', '/api/documents'], ['GET', '/api/units'],
            ['GET', '/api/roles'], ['GET', '/api/users'], ['GET', '/api/booking-rules'],
            ['GET', '/api/calendar'], ['POST', '/api/reservations'],
            ['POST', '/api/rooms/check-availability-batch'], ['GET', '/api/rooms'],
            ['POST', '/api/rooms'], ['GET', '/api/room-bookings'],
            ['GET', '/api/room-bookings/statistics'], ['GET', '/api/room-bookings/weekly-report'],
            ['GET', '/api/room-bookings/1/receipt'], ['GET', '/api/room-bookings/1/qrcode'],
            ['POST', '/api/room-bookings/1/complete'],
            // Dulu di RoomBookingWriteRemovedTest: tulis booking langsung sudah
            // lama diganti alur reservasi. Sebelum API halaman dihapus, dua
            // yang pertama 405 karena GET dengan path sama masih ada.
            ['POST', '/api/room-bookings'], ['POST', '/api/room-bookings/batch'],
            ['POST', '/api/room-bookings/1/approve'], ['POST', '/api/room-bookings/1/reject'],
            ['POST', '/api/room-bookings/1/cancel'],
        ];

        foreach ($removed as [$method, $uri]) {
            $this->json($method, $uri)->assertNotFound();
        }
    }

    public function test_endpoint_mesin_tetap_terdaftar(): void
    {
        $uris = collect(\Illuminate\Support\Facades\Route::getRoutes()->getRoutes())
            ->map(fn ($route) => $route->uri())
            ->filter(fn (string $uri) => str_starts_with($uri, 'api/'))
            ->sort()->values()->all();

        $this->assertSame([
            'api/dev/login',
            'api/dev/session',
            'api/room-bookings/{id}/verify',
            'api/rooms/{id}/image',
        ], $uris);
    }
}

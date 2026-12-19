<?php

namespace Tests\Feature;

use App\Providers\AppServiceProvider;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\URL;
use Tests\TestCase;

class UrlRootTest extends TestCase
{
    public function test_staging_boot_keeps_api_prefix_behind_proxy(): void
    {
        URL::useOrigin(null);
        config(['app.url' => 'https://apps-fsm.undip.ac.id/peminjaman-ruang-api-staging']);
        $this->app->instance('request', Request::create('https://apps-fsm.undip.ac.id/api/room-bookings/1/qrcode'));
        $this->app->detectEnvironment(fn () => 'staging');

        (new AppServiceProvider($this->app))->boot();

        $this->assertSame(
            'https://apps-fsm.undip.ac.id/peminjaman-ruang-api-staging/api/room-bookings/1/qrcode',
            url('/api/room-bookings/1/qrcode')
        );
    }

    public function test_asset_url_config_dan_asset_origin_dipakai(): void
    {
        $this->assertArrayHasKey('asset_url', config('app'));
        // Laravel 12 menggabungkan config bawaan framework, jadi kunci di atas
        // bisa ada tanpa dideklarasikan aplikasi. Pastikan config aplikasi sendiri
        // memuat kunci itu agar nilai env tidak bergantung pada default framework.
        $this->assertArrayHasKey('asset_url', require config_path('app.php'));

        URL::useAssetOrigin('https://cdn.example.test/peminjaman-ruang');

        $this->assertSame(
            'https://cdn.example.test/peminjaman-ruang/illustration.png',
            asset('illustration.png')
        );

        URL::useAssetOrigin(null);
    }

    public function test_route_web_bernama_memakai_prefix_staging(): void
    {
        URL::useOrigin(null);
        config(['app.url' => 'https://apps-fsm.undip.ac.id/peminjaman-ruang-staging']);
        $this->app->instance('request', Request::create('https://apps-fsm.undip.ac.id/verifikasi/1'));
        $this->app->detectEnvironment(fn () => 'staging');

        (new AppServiceProvider($this->app))->boot();

        $base = 'https://apps-fsm.undip.ac.id/peminjaman-ruang-staging';
        $this->assertSame("{$base}/room-bookings/1/qrcode", route('room-bookings.qrcode', 1));
        $this->assertSame("{$base}/room-bookings/1/receipt", route('room-bookings.receipt', 1));
        $this->assertSame("{$base}/documents/abc/file/proposal", route('documents.file', ['abc', 'proposal']));
        $this->assertSame("{$base}/verifikasi/1", route('verifikasi', 1));
    }

    public function test_route_gambar_ruang_publik_tetap_terdaftar(): void
    {
        $this->assertTrue(\Illuminate\Support\Facades\Route::has('api.rooms.image'));
        $this->assertStringEndsWith('/api/rooms/1/image', route('api.rooms.image', 1));
    }
}

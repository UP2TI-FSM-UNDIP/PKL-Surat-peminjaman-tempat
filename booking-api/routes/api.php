<?php

use App\Http\Controllers\Auth\DevAuthController;
use App\Http\Controllers\RoomBookingController;
use App\Http\Controllers\RoomController;
use App\Http\Middleware\EnsureDevLoginEnabled;
use Illuminate\Support\Facades\Route;

// Endpoint mesin yang tersisa setelah halaman pindah ke Inertia (desain §5.5).
// Halaman dan aksi tulis ada di routes/web.php.

// DEV ONLY: login tanpa SSO untuk pengembangan lokal dan e2e.
// Middleware mengembalikan 404 bila AUTH_DEV_LOGIN mati, APP_ENV bukan
// local/development, atau request bukan dari loopback.
Route::prefix('dev')
    ->middleware(['web', EnsureDevLoginEnabled::class])
    // Limiter `api` (60/menit per IP) dilepas: endpoint ini sudah dijaga
    // EnsureDevLoginEnabled (local + loopback) dan dipakai puluhan kali per suite e2e.
    ->withoutMiddleware(\Illuminate\Routing\Middleware\ThrottleRequests::class.':api')
    ->group(function () {
        Route::get('/session', [DevAuthController::class, 'session']);
        Route::post('/login', [DevAuthController::class, 'login'])
            ->middleware('throttle:dev-login');
    });

// Publik: verifikasi bukti peminjaman dari QR code (butuh token di URL).
Route::get('/room-bookings/{id}/verify', [RoomBookingController::class, 'verify'])
    ->whereNumber('id')
    ->middleware('throttle:30,1');

// Publik: gambar ruangan untuk <img>. URL-nya dirakit di klien
// (features/rooms/DetailRoomModal.tsx); nama route diuji UrlRootTest.
Route::get('/rooms/{id}/image', [RoomController::class, 'serveImage'])->name('api.rooms.image');

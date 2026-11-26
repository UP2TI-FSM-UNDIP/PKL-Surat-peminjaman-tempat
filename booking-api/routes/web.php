<?php

use Illuminate\Support\Facades\Route;
use Inertia\Inertia;

Route::get('/', fn () => Inertia::render('landing'))
    ->middleware('guest')
    ->name('landing');

// SSO Authentication Routes (public — accessed via Apache /peminjaman-ruang-api/auth/sso)
Route::prefix('auth/sso')->group(function () {
    Route::get('/', [App\Http\Controllers\Auth\SsoAuthController::class, 'authenticate']);
    Route::get('/redirect', [App\Http\Controllers\Auth\SsoAuthController::class, 'redirect']);
});

// Flow B: SSO memakai URL aplikasi langsung tanpa prefix auth/sso.
Route::get('/redirect', [App\Http\Controllers\Auth\SsoAuthController::class, 'redirect'])
    ->name('sso.exchange');

Route::get('/menunggu-role', function (\Illuminate\Http\Request $request) {
    $slug = $request->user()?->role?->slug;

    if ($slug) {
        return redirect(\App\Support\RoleHome::path($slug));
    }

    return \Inertia\Inertia::render('menunggu-role');
})->middleware('auth')->name('menunggu-role');

// Login lokal berbasis session untuk halaman web (Inertia). Endpoint token
// lama tetap ada di /api/login (routes/auth.php) untuk SPA lama.
Route::middleware('guest')->group(function () {
    Route::post('/login', [App\Http\Controllers\Auth\AuthenticatedSessionController::class, 'storeWeb'])
        ->middleware('throttle:5,1')
        ->name('login.web');
});

Route::middleware('auth')->group(function () {
    Route::post('/logout', [App\Http\Controllers\Auth\AuthenticatedSessionController::class, 'destroyWeb'])
        ->name('logout.web');
});

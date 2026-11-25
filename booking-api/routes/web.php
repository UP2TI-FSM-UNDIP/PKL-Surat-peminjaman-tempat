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

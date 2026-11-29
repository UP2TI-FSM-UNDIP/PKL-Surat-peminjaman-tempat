<?php

use App\Http\Controllers\Auth\AuthenticatedSessionController;
use Illuminate\Support\Facades\Route;

// Registrasi publik ditutup: akun dibuat otomatis saat login SSO pertama,
// dan role hanya ditetapkan oleh admin. (Sebelumnya POST /api/register menerima
// role_id dari client sehingga siapa pun bisa mendaftar sebagai Admin.)

Route::post('/login', [AuthenticatedSessionController::class, 'store'])
    ->middleware(['guest', 'throttle:5,1'])
    ->name('login');

// Pemulihan password dan verifikasi email pindah ke routes/web.php.

Route::post('/logout', [AuthenticatedSessionController::class, 'destroy'])
    ->middleware('auth:sanctum')
    ->name('logout');

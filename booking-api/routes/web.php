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

// Login lokal berbasis session (mode diatur auth.local_login).
Route::middleware('guest')->group(function () {
    Route::post('/login', [App\Http\Controllers\Auth\AuthenticatedSessionController::class, 'storeWeb'])
        ->middleware('throttle:5,1')
        ->name('login.web');
});

Route::middleware('auth')->group(function () {
    Route::post('/logout', [App\Http\Controllers\Auth\AuthenticatedSessionController::class, 'destroyWeb'])
        ->name('logout.web');

    Route::patch('/profile', [App\Http\Controllers\Web\ProfileController::class, 'update'])
        ->name('profile.update');
});

// Pemulihan password dan verifikasi email, dipindah dari grup api dengan nama
// dan throttle per route yang sama. Grup web menambah session dan CSRF; throttle
// global grup api (60/menit) tidak ikut. Respons sukses forgot/reset tetap JSON; verifikasi tetap redirect.
Route::middleware('guest')->group(function () {
    Route::post('/forgot-password', [App\Http\Controllers\Auth\PasswordResetLinkController::class, 'store'])
        ->middleware('throttle:3,1')
        ->name('password.email');
    Route::post('/reset-password', [App\Http\Controllers\Auth\NewPasswordController::class, 'store'])
        ->middleware('throttle:3,1')
        ->name('password.store');
});

Route::get('/verify-email/{id}/{hash}', App\Http\Controllers\Auth\VerifyEmailController::class)
    ->middleware(['auth', 'signed', 'throttle:6,1'])
    ->name('verification.verify');
Route::post('/email/verification-notification', [App\Http\Controllers\Auth\EmailVerificationNotificationController::class, 'store'])
    ->middleware(['auth', 'throttle:6,1'])
    ->name('verification.send');

// Halaman admin. /admin/rooms ada di grup terpisah (di bawah) agar tidak
// mewarisi role:admin; middleware grup Laravel bersifat menumpuk.
Route::middleware(['auth', 'role.assigned', 'role:admin'])
    ->prefix('admin')
    ->name('admin.')
    ->group(function () {
        Route::get('/', App\Http\Controllers\Web\Admin\DashboardController::class)->name('home');

        Route::controller(App\Http\Controllers\Web\Admin\BookingController::class)->group(function () {
            Route::get('/peminjaman', 'index')->name('peminjaman.index');
            Route::get('/peminjaman/baru', 'create')->name('peminjaman.create');
            Route::post('/peminjaman', 'store')->name('peminjaman.store');
            Route::post('/peminjaman/{id}/complete', 'complete')->whereNumber('id')->name('peminjaman.complete');
        });

        Route::controller(App\Http\Controllers\Web\Admin\UserController::class)->group(function () {
            Route::get('/users', 'index')->name('users.index');
            Route::post('/users', 'store')->name('users.store');
            Route::put('/users/{id}', 'update')->whereNumber('id')->name('users.update');
            Route::delete('/users/{id}', 'destroy')->whereNumber('id')->name('users.destroy');
        });

        Route::controller(App\Http\Controllers\Web\Admin\UnitController::class)->group(function () {
            Route::get('/units', 'index')->name('units.index');
            Route::post('/units', 'store')->name('units.store');
            Route::put('/units/{id}', 'update')->whereNumber('id')->name('units.update');
            Route::delete('/units/{id}', 'destroy')->whereNumber('id')->name('units.destroy');
        });

        Route::controller(App\Http\Controllers\Web\Admin\WorkflowController::class)->group(function () {
            Route::get('/workflows', 'index')->name('workflows.index');
            Route::put('/workflows/{id}', 'update')->whereNumber('id')->name('workflows.update');
            Route::post('/workflows/{id}/steps', 'addStep')->whereNumber('id')->name('workflows.steps.store');
            Route::put('/workflows/{id}/steps/{stepId}', 'updateStep')->whereNumber(['id', 'stepId'])->name('workflows.steps.update');
            Route::delete('/workflows/{id}/steps/{stepId}', 'deleteStep')->whereNumber(['id', 'stepId'])->name('workflows.steps.destroy');
        });

        Route::controller(App\Http\Controllers\Web\Admin\BookingPolicyController::class)->group(function () {
            Route::get('/kebijakan-peminjaman', 'index')->name('kebijakan.index');
            Route::put('/kebijakan-peminjaman', 'update')->name('kebijakan.update');
            Route::post('/kebijakan-peminjaman/recalculate', 'recalculate')->name('kebijakan.recalculate');
        });
    });
// Halaman peminjam: semua role yang boleh meminjam (ReservationController::BORROWER_ROLES).
Route::middleware(['auth', 'role.assigned', 'role:'.implode(',', App\Http\Controllers\ReservationController::BORROWER_ROLES)])
    ->prefix('peminjam')
    ->group(function () {
        Route::get('/', App\Http\Controllers\Web\Peminjam\DashboardController::class)->name('peminjam.home');
        Route::get('/pinjam', [App\Http\Controllers\Web\Peminjam\SubmissionController::class, 'index'])->name('peminjam.pinjam.index');

        Route::controller(App\Http\Controllers\Web\Peminjam\ReservationPageController::class)->group(function () {
            Route::get('/pinjam/baru', 'create')->name('peminjam.pinjam.create');
            Route::post('/pinjam', 'store')->name('peminjam.pinjam.store');
            Route::get('/pinjam/{id}', 'show')->name('peminjam.pinjam.show');
            Route::get('/pinjam/{id}/proposal', 'proposal')->name('peminjam.pinjam.proposal');
            Route::put('/pinjam/{id}/proposal', 'updateProposal')->name('peminjam.pinjam.proposal.update');
            Route::get('/pinjam/{id}/ringkasan', 'summary')->name('peminjam.pinjam.ringkasan');
            Route::post('/pinjam/{id}/submit', 'submit')->name('peminjam.pinjam.submit');
            Route::post('/pinjam/{id}/cancel', 'cancel')->name('peminjam.pinjam.cancel');
        });
    });
// Halaman approval: antrean, riwayat, detail + aksi untuk tiap role approver.
foreach (App\Http\Controllers\Web\ApprovalController::ROLES as $approvalRole) {
    Route::middleware(['auth', 'role.assigned', 'role:'.$approvalRole])
        ->prefix($approvalRole)
        ->name($approvalRole.'.')
        ->controller(App\Http\Controllers\Web\ApprovalController::class)
        ->group(function () {
            Route::get('/', 'index')->name('home');
            Route::get('/riwayat', 'history')->name('riwayat');
            Route::get('/{documentId}', 'show')->name('show');
            Route::post('/{documentId}/approve', 'approve')->name('approve');
            Route::post('/{documentId}/reject', 'reject')->name('reject');
            Route::post('/{documentId}/revise', 'revise')->name('revise');
        });
}
// Pembatalan peminjaman disetujui oleh Supervisor Sumberdaya (admin juga boleh).
Route::middleware(['auth', 'role.assigned', 'role:'.implode(',', App\Http\Controllers\Web\CancellationController::ROLES)])
    ->prefix('spv-sumberdaya')
    ->name('spv-sumberdaya.')
    ->controller(App\Http\Controllers\Web\CancellationController::class)
    ->group(function () {
        Route::get('/', 'index')->name('home');
        Route::get('/{documentId}', 'show')->name('show');
        Route::post('/{documentId}/cancel-approved', 'cancel')->name('cancel');
    });
// Manajemen ruang: admin + empat role pengelola, sengaja di luar grup role:admin.
Route::middleware(['auth', 'role.assigned', 'role:'.implode(',', App\Http\Controllers\Web\Admin\RoomController::ROLES)])
    ->prefix('admin/rooms')
    ->name('admin.rooms.')
    ->controller(App\Http\Controllers\Web\Admin\RoomController::class)
    ->group(function () {
        Route::get('/', 'index')->name('home');
        Route::post('/', 'store')->name('store');
        Route::put('/{id}', 'update')->whereNumber('id')->name('update');
        Route::delete('/{id}', 'destroy')->whereNumber('id')->name('destroy');
        Route::post('/{id}/images', 'uploadImage')->whereNumber('id')->name('images.store');
        Route::delete('/{id}/images', 'deleteImage')->whereNumber('id')->name('images.destroy');
    });

// File ber-session (proposal, QR, receipt) untuk halaman Inertia.
Route::middleware(['auth', 'role.assigned'])->group(function () {
    Route::get('/documents/{id}/file/{type}', [App\Http\Controllers\Web\FileController::class, 'documentFile'])
        ->name('documents.file');
    Route::get('/room-bookings/{id}/qrcode', [App\Http\Controllers\Web\FileController::class, 'qrcode'])
        ->whereNumber('id')
        ->name('room-bookings.qrcode');
    Route::get('/room-bookings/{id}/receipt', [App\Http\Controllers\Web\FileController::class, 'receipt'])
        ->whereNumber('id')
        ->name('room-bookings.receipt');
});

// Verifikasi publik bukti peminjaman (isi QR code).
Route::get('/verifikasi/{bookingId}', [App\Http\Controllers\Web\VerificationController::class, 'show'])
    ->middleware('throttle:30,1')
    ->name('verifikasi');

// JSON internal ber-session untuk wizard reservasi (aturan per tanggal dan
// cek bentrok per slot). Data halaman lainnya lewat props Inertia.
// throttle:api mempertahankan limiter yang dulu dipasang grup api (60/menit per user).
Route::middleware(['auth', 'role.assigned', 'throttle:api'])->group(function () {
    Route::get('/booking-rules', [App\Http\Controllers\BookingRuleController::class, 'show'])
        ->name('booking-rules.show');
    Route::post('/rooms/check-availability-batch', [App\Http\Controllers\ReservationController::class, 'checkAvailability'])
        ->name('rooms.availability-batch');
});

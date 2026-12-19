<?php

namespace App\Support;

use Illuminate\Http\Request;

class RoleHome
{
    public const PATHS = [
        'admin' => '/admin',
        // Approver mendarat di beranda peminjam yang memuat ringkasan antrean.
        'staff-akademik' => '/peminjam',
        'spv-akademik' => '/peminjam',
        'wadek1' => '/peminjam',
        'spv-sumberdaya' => '/peminjam',
        'peminjam' => '/peminjam',
        'dosen' => '/peminjam',
    ];

    public static function path(?string $slug): string
    {
        if ($slug === null || $slug === '') {
            return '/menunggu-role';
        }

        return self::PATHS[$slug] ?? '/peminjam';
    }

    /**
     * Navigasi halaman (GET/HEAD yang tidak meminta JSON, termasuk kunjungan
     * Inertia) boleh dialihkan; aksi dan request JSON harus tetap ditolak 403.
     */
    public static function isPageVisit(Request $request): bool
    {
        return $request->isMethodSafe() && ! $request->expectsJson();
    }
}

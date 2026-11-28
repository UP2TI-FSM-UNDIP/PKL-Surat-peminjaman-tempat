<?php

namespace App\Support;

class RoleHome
{
    public const PATHS = [
        'admin' => '/admin',
        // Approver mendarat di beranda peminjam yang memuat ringkasan antrean.
        'wadek2' => '/peminjam',
        'manajer-tata-usaha' => '/peminjam',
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
}

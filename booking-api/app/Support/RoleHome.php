<?php

namespace App\Support;

class RoleHome
{
    public const PATHS = [
        'admin' => '/admin',
        'wadek2' => '/wadek2',
        'manajer-tata-usaha' => '/manajer-tata-usaha',
        'spv-sumberdaya' => '/spv-sumberdaya',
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

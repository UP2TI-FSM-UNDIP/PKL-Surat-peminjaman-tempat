<?php

// Selaras dengan booking-web/src/layouts/menu-config.ts versi main.
// Penyetuju dan admin juga bisa melihat kalender dan meminjam ruang.
$ownBooking = [
    'label' => 'Peminjaman',
    'items' => [
        ['title' => 'Pinjam Ruang', 'url' => '/peminjam/pinjam/baru', 'icon' => 'CalendarPlus'],
        ['title' => 'Pengajuan Saya', 'url' => '/peminjam/pinjam', 'icon' => 'FileText'],
    ],
];

$approval = fn (string $base): array => [
    [
        'label' => 'Persetujuan',
        'items' => [
            ['title' => 'Beranda', 'url' => '/peminjam', 'icon' => 'Home'],
            ['title' => 'Antrean', 'url' => $base, 'icon' => 'ClipboardList'],
            ['title' => 'Riwayat', 'url' => $base.'/riwayat', 'icon' => 'History'],
            ['title' => 'Manajemen Ruang', 'url' => '/admin/rooms', 'icon' => 'Building2'],
        ],
    ],
    $ownBooking,
];

$borrower = [[
    'label' => 'Menu Utama',
    'items' => [
        ['title' => 'Dashboard', 'url' => '/peminjam', 'icon' => 'Home'],
        ['title' => 'Reservasi Ruang', 'url' => '/peminjam/pinjam/baru', 'icon' => 'CalendarDays'],
        ['title' => 'Daftar Pengajuan', 'url' => '/peminjam/pinjam', 'icon' => 'ClipboardList'],
    ],
]];

return [
    'roles' => [
        'admin' => [
            ['label' => 'Dashboard', 'items' => [
                ['title' => 'Dashboard', 'url' => '/admin', 'icon' => 'LayoutDashboard'],
            ]],
            ['label' => 'Ruang', 'items' => [
                ['title' => 'Daftar Peminjaman', 'url' => '/admin/peminjaman', 'icon' => 'ClipboardList'],
                ['title' => 'Manajemen Ruang', 'url' => '/admin/rooms', 'icon' => 'Building2'],
                ['title' => 'Kebijakan Peminjaman', 'url' => '/admin/kebijakan-peminjaman', 'icon' => 'CalendarDays'],
            ]],
            ['label' => 'Konfigurasi', 'items' => [
                ['title' => 'Manajemen Pengguna', 'url' => '/admin/users', 'icon' => 'Users'],
                ['title' => 'Manajemen Unit', 'url' => '/admin/units', 'icon' => 'Building2'],
                ['title' => 'Manajemen Alur', 'url' => '/admin/workflows', 'icon' => 'DoorOpen'],
            ]],
            ['label' => 'Peminjaman Saya', 'items' => $ownBooking['items']],
        ],
        'wadek2' => $approval('/wadek2'),
        'manajer-tata-usaha' => $approval('/manajer-tata-usaha'),
        'spv-sumberdaya' => $approval('/spv-sumberdaya'),
        'peminjam' => $borrower,
        'dosen' => $borrower,
    ],
];

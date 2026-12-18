<?php

namespace App\Services;

use App\Models\User;
use App\Models\UserDirectory;

/**
 * Melengkapi profil user SSO dari direktori identitas (tabel user_directory).
 *
 * Hanya NIM/NIP yang diisi. Nama tetap mengikuti SSO, sedangkan role dan unit
 * tidak disentuh (approver alur persetujuan dicari di unit FAKULTAS, jadi unit
 * tidak boleh berpindah otomatis).
 */
class ProfileDirectoryService
{
    /**
     * Isi NIM/NIP user dari direktori bila profilnya belum lengkap.
     * Mengembalikan true bila profil berhasil dilengkapi.
     */
    public function autoComplete(User $user): bool
    {
        if ($user->is_profile_completed || filled($user->nim_nip) || blank($user->email)) {
            return false;
        }

        $entry = UserDirectory::where('email', mb_strtolower(trim($user->email)))->first();
        if (!$entry || blank($entry->nim_nip)) {
            return false;
        }

        // NIM/NIP unik: jangan rebut nomor yang sudah dipakai akun lain.
        if (User::where('nim_nip', $entry->nim_nip)->whereKeyNot($user->id)->exists()) {
            return false;
        }

        $user->update([
            'nim_nip' => $entry->nim_nip,
            'is_profile_completed' => true,
        ]);

        return true;
    }

    /**
     * Lengkapi semua user yang profilnya belum lengkap. Mengembalikan jumlah user yang dilengkapi.
     */
    public function backfill(): int
    {
        $count = 0;

        User::where('is_profile_completed', false)
            ->whereNull('nim_nip')
            ->orderBy('id')
            ->each(function (User $user) use (&$count) {
                if ($this->autoComplete($user)) {
                    $count++;
                }
            });

        return $count;
    }
}

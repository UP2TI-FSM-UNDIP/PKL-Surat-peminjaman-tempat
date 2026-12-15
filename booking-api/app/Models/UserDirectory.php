<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/**
 * Satu baris direktori identitas (email → NIM/NIP) hasil impor dari aplikasi lain.
 */
class UserDirectory extends Model
{
    protected $table = 'user_directory';

    protected $fillable = [
        'email',
        'nim_nip',
        'name',
        'user_type',
        'unit_code',
        'source',
    ];
}

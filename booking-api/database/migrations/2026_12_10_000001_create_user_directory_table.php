<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Direktori identitas pegawai (email UNDIP → NIP) yang diimpor dari aplikasi lain
 * (saat ini: Survei FSM). Dipakai untuk melengkapi profil user SSO secara otomatis
 * sehingga modal "Lengkapi Profil" tidak perlu muncul.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('user_directory', function (Blueprint $table) {
            $table->id();
            $table->string('email')->unique(); // selalu huruf kecil
            $table->string('nim_nip', 50);
            $table->string('name')->nullable();
            $table->string('user_type', 30)->nullable();
            $table->string('unit_code', 100)->nullable();
            $table->string('source', 30)->default('survey');
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('user_directory');
    }
};

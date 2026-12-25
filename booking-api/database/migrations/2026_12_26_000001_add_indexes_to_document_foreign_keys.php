<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** PostgreSQL tidak membuat index otomatis untuk foreign key. */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('documents', function (Blueprint $table) {
            $table->index(['creator_id', 'created_at']);
            $table->index('current_holder_id');
        });
        Schema::table('document_logs', function (Blueprint $table) {
            $table->index('document_id');
            $table->index(['user_id', 'action']);
        });
    }

    public function down(): void
    {
        Schema::table('document_logs', function (Blueprint $table) {
            $table->dropIndex(['user_id', 'action']);
            $table->dropIndex(['document_id']);
        });
        Schema::table('documents', function (Blueprint $table) {
            $table->dropIndex(['current_holder_id']);
            $table->dropIndex(['creator_id', 'created_at']);
        });
    }
};

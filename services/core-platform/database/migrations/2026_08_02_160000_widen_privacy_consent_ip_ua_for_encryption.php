<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * ADR-NX-037 — consent IP/UA need TEXT: Laravel encrypted payloads exceed string(45/512).
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('privacy_consents', function (Blueprint $table) {
            $table->text('ip')->nullable()->change();
            $table->text('user_agent')->nullable()->change();
        });
    }

    public function down(): void
    {
        Schema::table('privacy_consents', function (Blueprint $table) {
            $table->string('ip', 45)->nullable()->change();
            $table->string('user_agent', 512)->nullable()->change();
        });
    }
};

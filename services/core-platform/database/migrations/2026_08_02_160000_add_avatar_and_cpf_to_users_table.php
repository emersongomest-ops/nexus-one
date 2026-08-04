<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * RN request: avatar upload + CPF field on the account/profile dropdown. `cpf` follows the
 * same `encrypted` cast convention as support_pin/notes_internal (ADR-NX-021) — it is
 * classified sensitive personal data under LGPD and must never be stored plaintext.
 * `avatar_path` is a relative path on the public disk, not a full URL, so the base host can
 * change without a data migration.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table): void {
            $table->string('avatar_path')->nullable()->after('email');
            $table->text('cpf')->nullable()->after('avatar_path');
        });
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $table): void {
            $table->dropColumn(['avatar_path', 'cpf']);
        });
    }
};

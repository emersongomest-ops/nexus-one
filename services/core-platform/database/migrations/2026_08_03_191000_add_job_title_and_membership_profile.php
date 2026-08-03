<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** USR-01 — cargo on users + permission profile on membership. */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table): void {
            $table->string('job_title', 120)->nullable()->after('cpf');
        });

        Schema::table('tenant_memberships', function (Blueprint $table): void {
            $table->foreignUlid('permission_profile_id')
                ->nullable()
                ->after('tags')
                ->constrained('permission_profiles')
                ->nullOnDelete();
        });
    }

    public function down(): void
    {
        Schema::table('tenant_memberships', function (Blueprint $table): void {
            $table->dropConstrainedForeignId('permission_profile_id');
        });

        Schema::table('users', function (Blueprint $table): void {
            $table->dropColumn('job_title');
        });
    }
};

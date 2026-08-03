<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** ENV-01 — plan/seats metadata on tenants for platform.super CRUD. */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('tenants', function (Blueprint $table) {
            $table->string('plan_code', 64)->nullable()->after('status');
            $table->unsignedInteger('seat_quota')->nullable()->after('plan_code');
        });
    }

    public function down(): void
    {
        Schema::table('tenants', function (Blueprint $table) {
            $table->dropColumn(['plan_code', 'seat_quota']);
        });
    }
};

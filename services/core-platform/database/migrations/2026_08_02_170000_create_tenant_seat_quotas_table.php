<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** ADR-NX-040 — Core mirror of Billing plan max_seats for fail-soft sync. */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('tenant_seat_quotas', function (Blueprint $table) {
            $table->string('tenant_id', 26)->primary();
            $table->unsignedInteger('max_seats');
            $table->string('source', 32)->default('billing');
            $table->timestamp('synced_at');
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('tenant_seat_quotas');
    }
};

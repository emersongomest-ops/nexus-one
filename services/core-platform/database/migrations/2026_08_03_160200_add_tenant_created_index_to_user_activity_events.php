<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * T7 tenant audit list filters by tenant_id + created_at — complement user_id index.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('user_activity_events', function (Blueprint $table): void {
            $table->index(['tenant_id', 'created_at'], 'user_activity_events_tenant_created_index');
        });
    }

    public function down(): void
    {
        Schema::table('user_activity_events', function (Blueprint $table): void {
            $table->dropIndex('user_activity_events_tenant_created_index');
        });
    }
};

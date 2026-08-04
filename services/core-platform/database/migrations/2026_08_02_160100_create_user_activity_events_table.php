<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * RN request: "devemos poder acessar o perfil do usuário, que por sua vez deve mostrar uma
 * readline igual do Instagram" — a reverse-chronological feed of what this user has done.
 * Existing audit listeners (LogAuthTokenActivity, LogMembershipActivity) only wrote to the
 * structured log, which isn't queryable per-user for a UI; this table is what makes a real
 * timeline possible without re-deriving it from the log stream.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('user_activity_events', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('user_id')->constrained('users')->cascadeOnDelete();
            $table->foreignUlid('tenant_id')->nullable()->constrained('tenants')->nullOnDelete();
            $table->string('type', 64);
            $table->json('meta')->nullable();
            $table->timestamp('created_at')->useCurrent();

            $table->index(['user_id', 'created_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('user_activity_events');
    }
};

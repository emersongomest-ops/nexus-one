<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('billing_plans', function (Blueprint $table): void {
            $table->ulid('id')->primary();
            $table->string('code', 64)->unique();
            $table->string('name');
            $table->unsignedBigInteger('price_minor');
            $table->string('currency', 3)->default('BRL');
            $table->string('interval', 16)->default('monthly');
            $table->boolean('active')->default(true);
            $table->timestamps();
        });

        Schema::create('tenant_subscriptions', function (Blueprint $table): void {
            $table->ulid('id')->primary();
            $table->foreignUlid('tenant_id')->constrained('tenants')->cascadeOnDelete();
            $table->foreignUlid('billing_plan_id')->constrained('billing_plans')->restrictOnDelete();
            $table->string('status', 32)->default('active');
            $table->timestamp('starts_at')->nullable();
            $table->timestamp('ends_at')->nullable();
            $table->timestamps();

            $table->unique('tenant_id');
            $table->index(['billing_plan_id', 'status']);
        });

        Schema::create('usage_events', function (Blueprint $table): void {
            $table->ulid('id')->primary();
            $table->foreignUlid('tenant_id')->constrained('tenants')->cascadeOnDelete();
            $table->string('request_id', 64);
            $table->string('meter', 64);
            $table->unsignedInteger('units');
            $table->json('meta')->nullable();
            $table->timestamp('recorded_at');
            $table->timestamps();

            $table->unique(['tenant_id', 'request_id', 'meter']);
            $table->index(['tenant_id', 'recorded_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('usage_events');
        Schema::dropIfExists('tenant_subscriptions');
        Schema::dropIfExists('billing_plans');
    }
};

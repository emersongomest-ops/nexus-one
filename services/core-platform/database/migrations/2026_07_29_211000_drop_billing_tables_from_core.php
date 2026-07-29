<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\Schema;

/** Billing tables moved to services/billing (ADR-NX-008). */
return new class extends Migration
{
    public function up(): void
    {
        Schema::dropIfExists('usage_events');
        Schema::dropIfExists('tenant_subscriptions');
        Schema::dropIfExists('billing_plans');
    }

    public function down(): void
    {
        // Schema lives in services/billing.
    }
};

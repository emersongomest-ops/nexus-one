<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\Schema;

/** Drop tickets if a prior Core seed created them (moved to ticket-intelligence). */
return new class extends Migration
{
    public function up(): void
    {
        Schema::dropIfExists('tickets');
    }

    public function down(): void
    {
        // Intentionally empty — tickets schema lives in ticket-intelligence.
    }
};

<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * ADR-NX-011 follow-up — custom permission profiles (RN request: "tela para criar permissões
 * e perfis"). Deliberately NOT using BelongsToTenant: a `scope='platform'` profile (created
 * by platform.super) can span multiple chosen tenants, which a single tenant_id column and
 * the fail-closed BelongsToTenantScope can't represent. `permission_profile_tenants` is the
 * single source of truth for "which tenants can use this profile" — a scope='tenant' profile
 * always has exactly one row there (its own tenant); a scope='platform' profile has however
 * many tenants its super creator chose.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('permission_profiles', function (Blueprint $table): void {
            $table->ulid('id')->primary();
            $table->string('name', 120);
            $table->text('description')->nullable();
            /** tenant = created by a tenant owner/admin, usable only in their own tenant.
             *  platform = created by platform.super, usable in whichever tenants they chose. */
            $table->string('scope', 16);
            /** Owning tenant for scope=tenant profiles; null for scope=platform. */
            $table->foreignUlid('owner_tenant_id')->nullable()->constrained('tenants')->nullOnDelete();
            $table->foreignId('created_by_user_id')->constrained('users')->cascadeOnDelete();
            /** Only platform.super may create/see a profile with this true (RN: "só o super
             *  vai poder dar permissão full do sistema"). */
            $table->boolean('grants_platform_super')->default(false);
            /** Default false: a profile "above" the viewer's level (grants_platform_super,
             *  or platform-scope not assigned to their tenant) is hidden from tenant admins
             *  unless explicitly flagged visible (RN: "não deve aparecer perfis acima... mas
             *  podemos ter uma flag para marcar se é visivel para o cliente"). */
            $table->boolean('visible_to_client')->default(false);
            /** Allowlisted capability strings — see App\Domain\Shared\PermissionCapability. */
            $table->json('capabilities');
            $table->timestamps();

            $table->index(['scope', 'owner_tenant_id']);
        });

        Schema::create('permission_profile_tenants', function (Blueprint $table): void {
            $table->id();
            $table->foreignUlid('permission_profile_id')->constrained('permission_profiles')->cascadeOnDelete();
            $table->foreignUlid('tenant_id')->constrained('tenants')->cascadeOnDelete();
            $table->timestamps();

            // MySQL identifier limit is 64 chars; Laravel's auto name exceeds that.
            $table->unique(['permission_profile_id', 'tenant_id'], 'ppt_profile_tenant_uq');
            $table->index('tenant_id');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('permission_profile_tenants');
        Schema::dropIfExists('permission_profiles');
    }
};

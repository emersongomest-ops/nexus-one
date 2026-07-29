<?php

use App\Models\Concerns\BelongsToTenantScope;
use App\Models\Ticket;
use App\Support\Tenant\TenantMembershipService;
use Illuminate\Support\Facades\Broadcast;

/*
| Nexus One rooms (ADR-NX-006 / WEBSOCKETS_ROOMS.md)
| Presence exige membership ativa no tenant (RN-RT-002 / RN-CORE-005).
*/

Broadcast::channel('App.Models.User.{id}', function ($user, $id) {
    return (int) $user->id === (int) $id;
});

Broadcast::channel('tenant.{tenantId}', function ($user, string $tenantId) {
    $ok = app(TenantMembershipService::class)
        ->userHasActiveMembership((int) $user->id, $tenantId);

    return $ok ? ['id' => $user->id, 'name' => $user->name] : false;
});

Broadcast::channel('tenant.{tenantId}.ticket.{ticketId}', function ($user, string $tenantId, string $ticketId) {
    $ok = app(TenantMembershipService::class)
        ->userHasActiveMembership((int) $user->id, $tenantId);

    if (! $ok) {
        return false;
    }

    $exists = Ticket::query()
        ->withoutGlobalScope(BelongsToTenantScope::class)
        ->where('tenant_id', $tenantId)
        ->whereKey($ticketId)
        ->exists();

    return $exists ? ['id' => $user->id, 'name' => $user->name] : false;
});

Broadcast::channel('tenant.{tenantId}.conversation.{conversationId}', function ($user, string $tenantId, string $conversationId) {
    return app(TenantMembershipService::class)
        ->userHasActiveMembership((int) $user->id, $tenantId);
});

Broadcast::channel('tenant.{tenantId}.ops', function ($user, string $tenantId) {
    return app(TenantMembershipService::class)
        ->userHasActiveMembership((int) $user->id, $tenantId);
});

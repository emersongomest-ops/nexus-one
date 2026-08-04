<?php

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

// Ownership of ticket IDs lives in ticket-intelligence (ADR-NX-008).
// Until room-auth proxy exists, membership gate is the floor (RN-RT-002).
Broadcast::channel('tenant.{tenantId}.ticket.{ticketId}', function ($user, string $tenantId, string $_ticketId) {
    $ok = app(TenantMembershipService::class)
        ->userHasActiveMembership((int) $user->id, $tenantId);

    return $ok ? ['id' => $user->id, 'name' => $user->name] : false;
});

Broadcast::channel('tenant.{tenantId}.conversation.{conversationId}', function ($user, string $tenantId, string $_conversationId) {
    $ok = app(TenantMembershipService::class)
        ->userHasActiveMembership((int) $user->id, $tenantId);

    return $ok ? ['id' => $user->id, 'name' => $user->name] : false;
});

Broadcast::channel('tenant.{tenantId}.ops', function ($user, string $tenantId) {
    return app(TenantMembershipService::class)
        ->userHasActiveMembership((int) $user->id, $tenantId);
});

// Private inbox room — self + active membership (ADR-NX-028 / D-CHAT-01).
Broadcast::channel('tenant.{tenantId}.user.{userId}', function ($user, string $tenantId, string $userId) {
    if ((string) $user->id !== (string) $userId) {
        return false;
    }

    return app(TenantMembershipService::class)
        ->userHasActiveMembership((int) $user->id, $tenantId);
});

// RN: "ticket aberto notifica quem tem a mesma área" — only members tagged with this
// team may join the room, so only the right people ever receive the broadcast.
Broadcast::channel('tenant.{tenantId}.team.{team}', function ($user, string $tenantId, string $team) {
    return in_array((int) $user->id, app(TenantMembershipService::class)
        ->activeUserIdsWithTag($tenantId, $team), true);
});

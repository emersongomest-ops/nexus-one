<?php

use Illuminate\Support\Facades\Broadcast;

/*
| Nexus One rooms (ADR-NX-006 / WEBSOCKETS_ROOMS.md)
| Auth real: ABAC + tenant_id — stub inicial só valida autenticação.
*/

Broadcast::channel('App.Models.User.{id}', function ($user, $id) {
    return (int) $user->id === (int) $id;
});

Broadcast::channel('tenant.{tenantId}', function ($user, string $tenantId) {
    // TODO: ABAC — membership no tenant
    return $user !== null ? ['id' => $user->id, 'name' => $user->name] : false;
});

Broadcast::channel('tenant.{tenantId}.ticket.{ticketId}', function ($user, string $tenantId, string $ticketId) {
    // TODO: ABAC — acesso ao ticket no tenant
    return $user !== null ? ['id' => $user->id, 'name' => $user->name] : false;
});

Broadcast::channel('tenant.{tenantId}.conversation.{conversationId}', function ($user, string $tenantId, string $conversationId) {
    // TODO: ABAC — acesso à conversation
    return $user !== null;
});

Broadcast::channel('tenant.{tenantId}.ops', function ($user, string $tenantId) {
    // TODO: ABAC — papel ops/supervisor
    return $user !== null;
});

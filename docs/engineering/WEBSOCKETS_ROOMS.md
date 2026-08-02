# WebSockets & Rooms — Nexus One

## Stack

Laravel **Reverb** + Laravel Echo no Next (client). Channels privados e **presence** = rooms.

## Convenção de rooms

| Channel | Tipo | Uso |
|---------|------|-----|
| `tenant.{tenantId}` | Presence | Quem está online no tenant |
| `tenant.{tenantId}.ticket.{ticketId}` | Presence/Private | Atendimento do ticket |
| `tenant.{tenantId}.conversation.{id}` | Presence | Thread omnichannel / IA (ADR-NX-027) |
| `tenant.{tenantId}.user.{userId}` | Private | Inbox DM multi-device (ADR-NX-028) |
| `tenant.{tenantId}.ops` | Private | Alertas SLA / ops |

## Regras

1. Join exige auth broadcasting + ABAC + mesmo `tenant_id`
2. Nunca room global cross-tenant
3. Eventos de domínio → `ShouldBroadcast` quando UI precisa realtime
4. Front (Next): só escuta; não decide RN

## Install (por serviço Laravel que broadcast)

```bash
php artisan install:broadcasting --reverb
```

Presence example (Laravel 13):

```php
return [new PresenceChannel('tenant.'.$tenantId.'.ticket.'.$ticketId)];
```

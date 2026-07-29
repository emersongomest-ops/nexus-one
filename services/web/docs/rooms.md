# Rooms — web (client)

Usar Echo com auth `/broadcasting/auth` do serviço emissor (ou BFF no Core).

Subscribe exemplos:

- `tenant.{tenantId}` (presence)
- `tenant.{tenantId}.ticket.{ticketId}` (presence)
- `tenant.{tenantId}.conversation.{id}` (private)

Nunca hardcodar join sem token de auth.

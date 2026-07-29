# Rooms — core-platform

Convenção global: `../../docs/engineering/WEBSOCKETS_ROOMS.md`.

Este serviço autoriza e pode broadcast:

- `tenant.{tenantId}` (presence)
- `tenant.{tenantId}.ops` (private)

Auth de channel: ABAC + tenant isolation.

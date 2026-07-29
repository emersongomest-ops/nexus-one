# Domain Shared — Core Platform

| Tipo | Path | RN/ADR |
|------|------|--------|
| Money VO | `app/Domain/Shared/Money.php` | RN-BILL-001 / ADR-NX-001 |
| DataClassification | `app/Domain/Shared/DataClassification.php` | RN-SEC-001 / ADR-NX-003 |
| TenantContext | `app/Support/Tenant/TenantContext.php` | RNF-NX-001 |
| Middleware | `app/Http/Middleware/EnsureTenantContext.php` | RNF-NX-001 |

API smoke: `GET /api/v1/context` + header `X-Tenant-Id`.

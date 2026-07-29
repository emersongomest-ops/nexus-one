# Domain Shared — Core Platform

| Tipo | Path | RN/ADR |
|------|------|--------|
| Money VO | `app/Domain/Shared/Money.php` | RN-BILL-001 / ADR-NX-001 |
| DataClassification | `app/Domain/Shared/DataClassification.php` | RN-SEC-001 / ADR-NX-003 |
| TenantContext | `app/Support/Tenant/TenantContext.php` | RNF-NX-001 |
| Middleware | `app/Http/Middleware/EnsureTenantContext.php` | RNF-NX-001 |

## Models

| Model | Path | Notas |
|-------|------|-------|
| Tenant | `app/Models/Tenant.php` | ULID, status active/suspended |
| FeatureFlag | `app/Models/FeatureFlag.php` | `BelongsToTenant` scope |
| BelongsToTenant | `app/Models/Concerns/BelongsToTenant.php` | global scope + auto tenant_id |

Error codes: `app/Domain/Shared/ErrorCode.php`

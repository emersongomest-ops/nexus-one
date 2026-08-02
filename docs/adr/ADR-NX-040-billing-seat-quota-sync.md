# ADR-NX-040 — Sync HTTP de seat quota Core ↔ Billing

## Status

Aceito — 2026-08-02

## Contexto

ADR-NX-012: Core lê `plan.max_seats` via GET Billing (Bearer do ator). Residual TECH_DEBT `D-ROAD-B`: sem espelho local nem push após subscribe — outage Billing caía sempre no `nexus.max_seats` flat.

## Decisão

1. Tabela Core `tenant_seat_quotas` (tenant_id PK, max_seats, source, synced_at).
2. **Pull:** `BillingSeatQuotaResolver` em GET Billing OK → upsert cache (`billing_pull`); em falha/404/sem Bearer → cache → config.
3. **Push:** Billing `SubscribeTenantToPlanAction` → best-effort `POST /api/v1/internal/billing/seat-quota` (`X-Nexus-Internal-Token`, host allowlist SSRF).
4. Fail-open: subscribe não falha se Core cair; invite não bloqueia se Billing/cache ausentes.

## Consequências

Residual HTTP sync **mitigado**. Residual: job de reconciliação periódica / invalidação explícita ao cancelar plano.

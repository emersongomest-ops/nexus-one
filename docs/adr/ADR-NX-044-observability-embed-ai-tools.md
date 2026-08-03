# ADR-NX-044 — Observabilidade embutida + tools da IA (plano)

## Status

Aceito (plano) — 2026-08-03 · implementação **não** nesta fatia

## Contexto

OBS-01 (auditoria R3): Diagnóstico só abre Grafana/Telescope/… em nova aba; sem gráficos no produto e sem tools de obs no AI Gateway.  
LOG-01 já entregou AppLogs in-app via BFF Loki allowlisted (`/api/obs/logs`).  
ADR-NX-024 permanece válido para o hub de links; este ADR planeja o próximo degrau **sem iframe em produção**.

## Decisão

### Fase A — já entregue / baseline
1. Links lab (ADR-NX-024) + AppLogs BFF Loki (host/service allowlist, auth Bearer).  
2. Auditoria de negócio continua em `/audit`; logs de app em `/app-logs`.

### Fase B — embed autenticado (lab → staging)
1. **Não** usar iframe Grafana anônimo em produção.  
2. Preferência: Grafana **Auth Proxy / JWT** + Origin allowlist + CSP `frame-ancestors` só do web Nexus.  
3. Lab pode experimentalmente embutir URL signed curta; feature flag `OBS_EMBED_ENABLED=false` default.  
4. Alternativa sem iframe: painéis via Grafana **HTTP API** (datasource proxy no BFF, mesma allowlist de hosts).

### Fase C — AI Gateway tools (tenant-scoped)
1. Tools allowlisted novos (ADR-NX-032/035):  
   - `obs_query_logs` → reutiliza regras do BFF Loki (service allowlist; nunca LogQL livre do modelo).  
   - `obs_query_metrics` → Prometheus `/api/v1/query` com queries **catalogadas** por serviço (sem PromQL livre).  
2. Principal + `tenant_id` obrigatórios; resposta truncada; sem PII de payload bruto.  
3. `platform.super` / `platform.diagnostics` para métricas cross-tenant; membros comuns = só AppLogs do tenant via labels já isoladas.

### Fase D — fora de escopo deste ADR
- Substituição do Grafana como source of truth.  
- Exportação massiva de logs para a Base de conhecimento.

## Critérios de aceite (quando implementar)
- Flag off → UI idêntica a ADR-NX-024 + AppLogs.  
- Flag on (lab) → painel embutido OU cards API sem URL de usuário.  
- Vitest/PHPUnit: tools rejeitam service/host fora da allowlist (SSRF).  
- Sem `dangerouslySetInnerHTML` / iframe sem CSP.

## Consequências
- Fecha plano OBS-01 na auditoria R3; residual de implementação fica TECH_DEBT rastreável.  
- Reduz risco SSRF/PII vs “deixar a IA inventar PromQL/LogQL”.

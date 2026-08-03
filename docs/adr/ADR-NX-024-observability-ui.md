# ADR-NX-024 — Observability product surface

## Status

Aceito — 2026-08-02

## Contexto

Stack Grafana/Prometheus/Loki/Jaeger sobe com `--profile obs`, mas o produto não apontava para as UIs (D-OBS-UI).

## Decisão

1. Aba **Diagnóstico** (`ServicesHubPanel`) lista links lab para as quatro UIs.  
2. URLs via `NEXT_PUBLIC_OBS_*` (defaults = portas PLATFORM_COMPOSE).  
3. Sem iframe embed (auth/CSP); `target=_blank` + `rel=noopener`.  
4. Só quem já vê Diagnóstico (`platform_diagnostics` / super).

## Consequências

`D-OBS-UI` mitigado. Dashboards Grafana provisionados = residual ops.


## Update 2026-08-03

- Grafana marked **hub**; **Laravel Telescope** (`/telescope` on Core :8001) listed as Core inspector.
- Support tools (Prometheus/Loki/Jaeger) demoted with prefer-Grafana hints.

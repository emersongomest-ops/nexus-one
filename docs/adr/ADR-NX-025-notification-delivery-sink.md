# ADR-NX-025 — Notification delivery sink

## Status

Aceito — 2026-08-02

## Contexto

Consumer Rabbit só logava (`D-NOTIF-01`). Precisa de sink auditável em lab sem SMTP/provider externo obrigatório.

## Decisão

1. Interface `DeliverySink.deliver(msg)`.  
2. Default: **JSONL file** (`NOTIFICATION_SINK_PATH`, default `./data/delivered.jsonl`) + log.  
3. Opcional: **webhook** `NOTIFICATION_WEBHOOK_URL` — POST JSON só para URL fixa de env (anti-SSRF; sem URL de usuário).  
4. UI Alertas: lista `delivered` recente + modal/notice ao detectar entrega após enqueue (poll).

## Consequências

`D-NOTIF-01` mitigado (lab). Email HTTP provider → **ADR-NX-041**. Saga multi-serviço = residual. SMTP nativo = residual.

# ADR-NX-041 — Notification HTTP email provider

## Status

Aceito — 2026-08-02

## Contexto

ADR-NX-025: sink JSONL + webhook. Residual `D-NOTIF-01`: provider de email real.

## Decisão

1. `HttpEmailSink` (`email_http`) — POST JSON para `NOTIFICATION_EMAIL_API_URL` (Mailpit/gateway lab).  
2. Host allowlist estrita (SSRF): `127.0.0.1`, `localhost`, `mailpit`, `mailhog`, `host.docker.internal`.  
3. Só canal `email`; `to` no enqueue ou `NOTIFICATION_EMAIL_DEFAULT_TO`; templates allowlisted + override subject/body.  
4. Composite com JSONL (e webhook se houver); off se URL/from ausentes. Sem dep SMTP nativa nesta fatia.

## Consequências

Residual email provider **mitigado** (lab HTTP). Residual: SMTP/nodemailer nativo, SMS provider, saga multi-serviço.

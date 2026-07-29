# DOM-CORE — Core Platform

Monólito modular. Contextos preparados para extração futura.

| Contexto | Responsabilidade |
|----------|------------------|
| Identity | Identidade de usuário/agente de serviço |
| IAM | Autenticação, sessão, MFA |
| Organization | Tenant, unidades, hierarquia |
| Permission | ABAC policies, grants especiais |
| Feature Flag | Flags por tenant/plano/usuário |
| Workflow | Integração com Workflow Engine |
| Audit | Trilha imutável de ações |
| Notification | Email, WhatsApp, in-app (canais) |
| Settings | Configuração por tenant |
| Localization | i18n, locale, timezone |
| Billing | Anticorpado até split — ver DOM-BILL |

## Regras seed

- RN-CORE-001: Toda operação mutável emite evento de domínio + audit entry
- RN-CORE-002: Feature flag default deny para capacidades premium
- RN-CORE-005: Room/API tenant-scoped (além de health/context público) exige membership ativa no tenant

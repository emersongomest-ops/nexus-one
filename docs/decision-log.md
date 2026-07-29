# Decision log — Nexus One

| Data | Contexto | Decisão | Regra |
|------|----------|---------|-------|
| 2026-07-28 | Produto | Nexus One Platform enterprise multi-tenant RN-driven | Este repositório |
| 2026-07-28 | Local do tooling de agentes | Exclusivo em `projects/nexus-one`; **não commit** `agents/` + `agent-runtime/` | `.gitignore` |
| 2026-07-28 | Money | Inteiros + currency | ADR-NX-001 |
| 2026-07-28 | Authz | ABAC | ADR-NX-002 |
| 2026-07-28 | Dados | Classificação 4 níveis | ADR-NX-003 |
| 2026-07-28 | Deploy shape | Core modular + microsserviços por capacidade | ADR-NX-004 |
| 2026-07-28 | LLM | Só via AI Gateway | ADR-NX-005 |
| 2026-07-28 | Stack | Laravel 13 + PHP 8.5 + Sail/Telescope + Next + Reverb rooms | ADR-NX-006 |
| 2026-07-28 | Env | Só `.env.example` no git; `.env` nunca; KEY/SECRET/VITE_* vazios no example | `ENV_POLICY.md` + `.gitignore` |
| 2026-07-28 | Layout | `services/*` com docs individuais por microsserviço | monorepo serviços |

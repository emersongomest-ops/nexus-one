# Campos sensíveis — encrypt / classificação

Fonte: ADR-NX-003 · ADR-NX-021 · ADR-NX-037 · RN-SEC-001.

| Campo | Serviço | Nível | Encrypt at rest | Notas |
|-------|---------|-------|-----------------|-------|
| `users.email` | Core | Confidencial | **não** | Login / unique index |
| `users.password` | Core | Restrito | hash (bcrypt) | Não reversible |
| `users.notes_internal` | Core | Confidencial | **sim** | ADR-021 |
| `users.support_pin` | Core | Confidencial | **sim** | ADR-021 |
| `privacy_consents.ip` | Core | Confidencial | **sim** | ADR-037 |
| `privacy_consents.user_agent` | Core | Confidencial | **sim** | ADR-037 |
| `accounts.primary_contact_email` | CX | Confidencial | **sim** (AES-GCM `enc:v1:`) | ADR-037; chave `CX_PII_KEY` / `NEXUS_INTERNAL_TOKEN` |
| Chat `body` | Notification | Interno/Confidencial | **não** (residual) | Sync Reverb; encrypt depois |
| AI conversation messages | AIG | Interno | **não** (residual) | SQLite lab |
| `users.cpf` | Core | Confidencial | **sim** | cast `encrypted` + ProfileAvatarCpfActivityTest |
| Money `*_minor` | vários | Interno | n/a | Inteiros ADR-001 |

Regra: nível Confidencial/Restrito **sem** justificativa operacional → encrypt (Laravel `encrypted` ou AES-GCM satélite).

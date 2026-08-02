# Design system — Nexus One (web)

Fonte de verdade visual do shell. RNF-NX-002 / RNF-NX-003. Painéis de domínio
evoluem depois; integrações externas fora de escopo.

## Moodboard (inspiração, sem APIs)

| Fonte | Emprestar |
|-------|-----------|
| Linear | Um destino claro; rail estreita |
| Discord | Destinos à esquerda |
| GitHub | Densidade útil; nav primária curta |
| Notion | Tipografia calma; superfície única |
| Figma | Toolbar mínima; estado ativo óbvio |
| Material 3 | Roles, state layers, shape — **sem** `@mui` |

Primary de marca = teal (`--nx-signal`), não purple stock M3. Fontes: Sora + IBM Plex.

## Tokens (CSS)

Definidos em `services/web/src/app/globals.css` (`:root` + `[data-theme]`).

Temas: `light` · `dark` · `mixed` (ADR-NX-017: **chrome** escuro rail/topbar + **conteúdo** claro).

| Role M3 (conceito) | Token Nexus |
|--------------------|-------------|
| primary / on-primary | `--nx-primary` / `--nx-on-primary` |
| surface / on-surface | `--nx-surface` / `--nx-on-surface` (alias de paper/ink) |
| surface-container | `--nx-surface-container` |
| outline | `--nx-outline` |
| state hover / focus | `--nx-state-hover` / `--nx-state-focus` |
| elevation 0–2 | `--nx-elev-0` … `--nx-elev-2` |
| type title / body / label | `--nx-type-title-*` / `--nx-type-body-*` / `--nx-type-label-*` |
| shape | `--radius` (medium), `--radius-sm` |

Legado `--nx-ink`, `--nx-paper`, `--nx-signal`, etc. permanece; aliases M3
apontam para esses valores.

## Shell

- **Topbar:** brand + tenant + prefs + **avatar menu** (Conta / Sair).
- **Rail (desktop):** Dashboard, Contas, Tickets, Knowledge (+ IA se role).
- **Overflow “Mais”:** Team, Billing, Workflows, Notifications, Account, Diagnostics (ABAC como hoje).
- **Mobile:** barra inferior com os mesmos primários + Mais.
- Atmosphere decorativa quieta (opacity baixa); sem clutter de cards no chrome.
- Avatar menu: ADR-NX-016.

## Fora de escopo (esta fundação)

- Redesign de painéis (`KnowledgePanel`, tickets, …)
- Integrações GitHub / Linear / Slack / Notion / Discord / Figma
- Pacote Material UI

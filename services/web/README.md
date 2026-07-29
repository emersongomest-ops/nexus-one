# Web — Next.js (React)

| Campo | Valor |
|-------|-------|
| Stack | **Next.js** (App Router) + React |
| Realtime | `laravel-echo` + `pusher-js` → Reverb |
| Porta | `3000` |
| RN no front | **Proibido** (RNF-NX-002 / RN-FE-001) |

## Env

```bash
cp .env.example .env.local   # nunca commit
npm run dev
```

Keys públicas (`NEXT_PUBLIC_REVERB_KEY`) só no `.env.local` — exemplo versionado fica **vazio**.
Copie `REVERB_APP_KEY` do Core → `NEXT_PUBLIC_REVERB_KEY`.

## Fluxo local

1. Core Sail em `:8001` + Reverb `:8080`
2. `npm run dev` → `http://localhost:3000`
3. Login: **só email/senha** → API devolve `default_tenant_id` + `tenants[]` via membership
4. Workspace: `GET /api/v1/me` + `Echo.join(tenant.{id})`

Demo seed (local DB): `demo@nexus.local` / senha do seed (`NEXUS_DEMO_PASSWORD` ou `demo123456`).

```bash
docker compose exec laravel.test php artisan db:seed
```

Tenants demo: `Nexus Demo` (owner) + `Nexus Partner` (admin) — seletor no workspace após login.

Reset de senha: `POST /api/v1/auth/forgot-password` → email (mailer `log` local). Em `local`/`testing` com mailer `log|array`, a API também devolve `debug_reset_url` para abrir `/reset-password` sem SMTP.

Logout: botão **Sair** no workspace chama `POST /api/v1/auth/logout` (revoga token Sanctum) e limpa `sessionStorage`.

### Demo feliz (local)

1. Seed no Core (`db:seed`) → `demo@nexus.local` / `demo123456`
2. Login em `:3000` → workspace com seletor **Nexus Demo** / **Nexus Partner**
3. **Sair** → token revogado; `/` sem sessão
4. **Esqueci a senha** → resposta com `debug_reset_url` (mailer log) → `/reset-password`
5. Auth mutável está em `throttle:5,1` — 429 vira mensagem i18n no web

Dashboard: `GET /api/v1/analytics/overview?period=7|30|90` — payload do Core via `AnalyticsOverviewProvider` (hoje `DemoAnalyticsCatalog`, `source: demo_catalog`). Front só consome; filtros/CSV locais. Money = inteiros minor units.

## Rooms

Ver `docs/rooms.md` e helper `src/lib/echo.ts`.

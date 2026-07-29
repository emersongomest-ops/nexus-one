# Core Platform

| Campo | Valor |
|-------|-------|
| Domínio | `DOM-CORE` |
| Stack | Laravel **13** · PHP **^8.5** · Sail **8.5** · Telescope · Reverb |
| Porta | `APP_PORT=8001` |
| Env | só `.env.example` no git |

## PHP 8.5

- `composer.json`: `"php": "^8.5"`
- `compose.yaml`: `runtimes/8.5` + `sail-8.5/app`

## Pacotes

- `laravel/telescope`
- `laravel/reverb` + channels (rooms)
- `predis/predis` (artisan no host Windows sem ext redis)

## Subir (Windows)

Git Bash `./vendor/bin/sail` **não** roda fora do WSL2. Use:

```bash
cd services/core-platform
cp .env.example .env   # preencher local; nunca commit
# Docker Desktop PRECISA estar rodando
export WWWUSER=1000 WWWGROUP=1000
docker compose --env-file .env up -d --build
docker compose exec laravel.test php artisan migrate
docker compose exec laravel.test php artisan reverb:start
```

Health: http://localhost:8001/up · Telescope: /telescope

Analytics: `GET /api/v1/analytics/overview?period=7|30|90` (sanctum + membership). Fonte atual: `DemoAnalyticsCatalog` bound a `AnalyticsOverviewProvider` (`source: demo_catalog`). Money = minor units (RN-BILL-001).

Docs: `docs/BOOTSTRAP.md` · Rooms: `docs/rooms.md`

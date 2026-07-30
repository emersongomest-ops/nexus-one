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

## Subir (portfólio — recomendado)

Stack único com satélites:

```bash
cd ../..   # projects/nexus-one
docker compose -f compose.platform.yaml --env-file .env.platform up -d
```

Doc: `../../docs/engineering/PLATFORM_COMPOSE.md`

## Subir Sail isolado (só debug)

Git Bash `./vendor/bin/sail` **não** roda fora do WSL2. Use:

```bash
cd services/core-platform
cp .env.example .env   # preencher local; nunca commit
export WWWUSER=1000 WWWGROUP=1000
docker compose --env-file .env up -d --build
docker compose exec laravel.test php artisan migrate
```

**Não** rode Sail e `compose.platform` ao mesmo tempo (conflito :8001 / :3307).

Health: http://localhost:8001/up · Telescope: /telescope

Identity / membership / ABAC only — analytics lives in `services/analytics` (:8008).

Docs: `docs/BOOTSTRAP.md` · Rooms: `docs/rooms.md`

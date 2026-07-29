# Bootstrap — Core Platform (PHP ^8.5)

## Pré-requisitos

- Docker Desktop
- PHP 8.5 CLI (Laragon) + Composer (só para `composer install` no host)
- Node 22+ (Vite)

## Passos

```bash
cd services/core-platform
cp .env.example .env
# preencher DB_PASSWORD, REVERB_APP_KEY, REVERB_APP_SECRET, APP_KEY via:
./vendor/bin/sail up -d --build
./vendor/bin/sail artisan key:generate
./vendor/bin/sail artisan migrate
./vendor/bin/sail artisan reverb:start
```

Health: http://localhost:8001/up  
Telescope: http://localhost:8001/telescope  

Rooms: ver `rooms.md` e `../../../docs/engineering/WEBSOCKETS_ROOMS.md`.

**Nunca** commit `.env`.

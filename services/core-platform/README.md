# Core Platform

| Campo | Valor |
|-------|-------|
| Domínio | `DOM-CORE` |
| Stack | Laravel **13** · PHP **8.5** · Sail · Telescope |
| Realtime | Reverb (rooms) |
| Porta API local | `8001` |
| Env | `.env.example` → copiar para `.env` local |

## Bootstrap

```bash
cd services/core-platform
composer create-project laravel/laravel . "^13.0"
php artisan install:broadcasting --reverb
php artisan telescope:install
./vendor/bin/sail up -d
```

Docs deste serviço: `docs/`. Domínio: `../../docs/domains/CORE_PLATFORM.md`.

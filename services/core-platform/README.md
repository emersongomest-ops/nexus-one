# Core Platform

| Campo | Valor |
|-------|-------|
| Domínio | `DOM-CORE` |
| Stack | Laravel **13** · PHP **^8.5** (obrigatório) · Sail **8.5** · Telescope |
| Realtime | Reverb (rooms) |
| Porta API local | `8001` (ajustar `APP_PORT` no `.env` local) |
| Env | `.env.example` → `cp` para `.env` (**nunca** commit) |

## PHP 8.5

- `composer.json` → `"php": "^8.5"`
- Sail → `compose.yaml` usa `vendor/laravel/sail/runtimes/8.5` e image `sail-8.5/app`
- CLI local (Laragon): PHP 8.5.x

## Bootstrap local

```bash
cd services/core-platform
cp .env.example .env   # preencher KEY/SECRET/PASSWORD só aqui
php artisan key:generate
# Sail já instalado (mysql+redis). Subir:
./vendor/bin/sail up -d
./vendor/bin/sail artisan migrate
# Pendente: telescope + reverb install
```

Docs deste serviço: `docs/`. Domínio: `../../docs/domains/CORE_PLATFORM.md`.

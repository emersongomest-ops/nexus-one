# Customer Experience

| Campo | Valor |
|-------|-------|
| Domínio | `DOM-CX` |
| Stack | Laravel **13** · PHP **8.5** · Sail · Telescope · Reverb |
| Porta | `8002` |
| Status | **Scaffold docs-only** — fora de `compose.platform.yaml` até RF (ver `docs/domains/INDEX.md`) |

```bash
composer create-project laravel/laravel . "^13.0"
php artisan install:broadcasting --reverb && php artisan telescope:install
```

Docs: `docs/` · Domínio: `../../docs/domains/CUSTOMER_EXPERIENCE.md`

# Changelog — Nexus One

## [Unreleased]

### Added

- AI Gateway Conversation State (SQLite): CRUD conversas + histórico multi-turn server-side; BFF `/api/ai/conversations*`; migração one-shot do `localStorage` (D-AIG-02 / ADR-NX-005)
- AI Gateway SSE streaming: `POST /api/v1/ai/completions/stream` + BFF + UI `completeAiStream` (D-AIG-03; Reverb rooms residual)

## [0.2.1] — 2026-07-28

### Security

- `.env` bloqueado no git; só `.env.example`
- Examples: KEY/SECRET/PASSWORD/VITE_* vazios (sem valores óbvios)
- `docs/security/ENV_POLICY.md`

## [0.2.0] — 2026-07-28

### Added

- `services/*` (8 APIs + web) com docs e `.env.example`
- ADR-NX-006 (Laravel 13 / PHP 8.5 / Sail / Telescope / Next / Reverb rooms)
- `WEBSOCKETS_ROOMS.md` + `docker-compose.yml` (MySQL/Redis)
- `.gitignore` focado: só sistema no git; agents fora

### Changed

- README/architecture alinhados à stack e à árvore `services/`

## [0.1.0] — 2026-07-28

### Added

- Scaffold documental (domínios, ADRs seed, AI pipeline, metas RN)

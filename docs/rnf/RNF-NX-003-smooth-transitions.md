# RNF-NX-003 — Transições suaves de UI

Toda transição de rota/modal/estado assíncrono com animação intencional (tipicamente 150–300ms; opacity/transform). Respeitar `prefers-reduced-motion`.

## Aceite (web)

- [x] Tokens `--motion` / `--ease` + `nx-fade` / `nx-fade-up`
- [x] `prefers-reduced-motion` reduz duração a ~1ms
- [x] Login ↔ workspace sem hard cut nos painéis principais

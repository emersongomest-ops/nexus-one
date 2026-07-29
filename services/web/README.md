# Web — Next.js (React)

| Campo | Valor |
|-------|-------|
| Stack | **Next.js** (App Router) + React |
| Realtime | `laravel-echo` + `pusher-js` → Reverb |
| Porta | `3000` |
| RN no front | **Proibido** |

## Env

```bash
cp .env.example .env.local   # nunca commit
npm run dev
```

Keys públicas (`NEXT_PUBLIC_REVERB_KEY`) só no `.env.local` — exemplo versionado fica **vazio**.

## Rooms

Ver `docs/rooms.md` e helper `src/lib/echo.ts`.

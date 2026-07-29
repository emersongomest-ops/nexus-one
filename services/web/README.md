# Web — Next.js (React)

| Campo | Valor |
|-------|-------|
| Stack | **Next.js** (React, App Router) |
| Realtime | Laravel Echo → Reverb (WebSocket **rooms**) |
| Porta | `3000` |
| RN no front | **Proibido** (RNF-NX-002) |
| Transições | Suaves (RNF-NX-003) |

## Bootstrap

```bash
cd services/web
npx create-next-app@latest . --typescript --eslint --app --src-dir
npm install laravel-echo pusher-js
cp .env.example .env.local
```

Docs: `docs/` · Rooms: `docs/rooms.md` · ADR-NX-006

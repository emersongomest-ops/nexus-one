# Bootstrap — web

```bash
cd services/web
cp .env.example .env.local
# preencher NEXT_PUBLIC_REVERB_KEY (mesmo valor local do core REVERB_APP_KEY)
npm run dev
```

Core Reverb precisa estar up (`docker compose` + `reverb:start`) para rooms.

# Env policy — Nexus One

## Regras absolutas

1. **`.env` nunca vai para o git** (nem `.env.local`, nem `.env.production`).
2. Só **`.env.example`** é versionado.
3. Fluxo: `cp .env.example .env` (ou `.env.local` no Next) e preencher **só na máquina**.

## Chaves óbvias — proibido no example com valor

Não commitiar valores (nem “falsos óbvios”) em:

- `*_KEY=`, `*_SECRET=`, `*_TOKEN=`, `*_PASSWORD=`
- `VITE_*_KEY=`, `VITE_*_SECRET=`
- `NEXT_PUBLIC_*_KEY=` quando for segredo (preferir vazio; público só se não for credencial)
- `APP_KEY=`, `REVERB_APP_KEY=`, `REVERB_APP_SECRET=`, `LLM_API_KEY=`, etc.

No `.env.example`: nomes das variáveis **com valor vazio**.

## Review

PR que adicionar `.env` ou `VITE_…_KEY=valor` / `…_SECRET=valor` → **bloquear**.

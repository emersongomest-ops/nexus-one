# Testing — Nexus One

## Ordem obrigatória (TDD + BDD)

1. **BDD** — cenário em `docs/bdd/*.feature` citando `RN-XXX` / `RF-NX-XXX`
2. **Teste vermelho** — Feature PHPUnit (API) e/ou Playwright (UI) que falha
3. **Implementação** mínima (Action/Domain; controller fino)
4. **Verde** — mesmo teste
5. **Playwright** — fluxo UI antes de declarar fatia web concluída (`04-mcp-policy`)

Proibido: implementar UI/API e só depois “lembrar” do teste. PHPUnit post-hoc ≠ TDD.

## Camadas

| Camada | Onde | Ferramenta |
|--------|------|------------|
| Unit | Domain/Support | PHPUnit Unit |
| API Feature | HTTP + middleware | PHPUnit Feature |
| UI E2E | browser | Playwright (`services/web`) |
| BDD | critérios legíveis | `docs/bdd/*.feature` |

## Smoke local (enquanto suite Playwright não estiver no package.json)

```bash
# requer: Core :8001, web :3000, seed demo, dep playwright instalada no web
cd services/web
npx playwright test   # após instalar @playwright/test
```

Script experimental: `scripts/smoke-auth.mjs` (só após `npm i -D playwright`).

## Demo seed

`demo@nexus.local` / `NEXUS_DEMO_PASSWORD` ou `demo123456`.

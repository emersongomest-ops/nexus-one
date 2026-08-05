# Plano de commit — lote da auditoria (R7)

> Gerado por triagem da working tree. **65 arquivos, todos desta auditoria** — verificado que
> não há trabalho de outro agente misturado (`git status` limpo em notification/ai-gateway/web/
> Feature tests do Core).
>
> **Nunca use `git add .` neste tree.** Os comandos abaixo são explícitos de propósito.

## Antes de qualquer coisa

```bash
cd projects/nexus-one
git status --porcelain > /tmp/antes.txt   # rede de segurança: estado inicial
```

Sobre CRLF: o git vai avisar `CRLF will be replaced by LF` em vários arquivos. Isso é o
`.gitattributes` normalizando na entrada — **é o comportamento desejado**, não sujeira.
Verificado: dos 52 arquivos rastreados modificados, **zero** são alteração só de fim de linha.

---

## Lote A — Autorização e segurança

O maior e o mais importante. Fecha o R5-01 de verdade (antes o gate era decorativo em
ticket-intelligence), remove os forks de auth e adiciona a suíte de regressão.

```bash
git add \
  packages/satellite-kit/src/authz.ts \
  packages/satellite-kit/src/index.ts \
  packages/satellite-kit/tests/authz.test.ts \
  packages/satellite-kit/tests/authzRegression.test.ts \
  services/analytics/src/app.ts \
  services/analytics/src/http/auth.ts \
  services/analytics/src/http/resilience/introspectGate.ts \
  services/billing/app/Http/Middleware/AuthenticateViaCore.php \
  services/billing/app/Support/Auth/AuthPrincipal.php \
  services/core-platform/app/Application/Membership/RevokeTenantMembershipAction.php \
  services/core-platform/app/Domain/Shared/PermissionCapability.php \
  services/core-platform/app/Http/Controllers/Api/V1/TenantMembershipController.php \
  services/core-platform/app/Support/Authz/PermissionProfilePolicy.php \
  services/core-platform/tests/Feature/MembershipCapabilityEnforcementTest.php \
  services/core-platform/tests/Feature/PermissionProfileCrudTest.php \
  services/customer-experience/src/routes.ts \
  services/knowledge-intelligence/src/routes.ts \
  services/knowledge-intelligence/tests/contextBuilder.test.ts \
  services/knowledge-intelligence/tests/retrieve.test.ts \
  services/notification/src/alertsAuthz.ts \
  services/ticket-intelligence/src/app.ts \
  services/ticket-intelligence/src/http/auth.ts \
  services/ticket-intelligence/src/http/boards.ts \
  services/ticket-intelligence/src/http/gmuds.ts \
  services/ticket-intelligence/src/http/resilience/introspectGate.ts \
  services/ticket-intelligence/src/http/tickets.ts \
  services/ticket-intelligence/tests/introspectGate.test.ts \
  services/web/e2e/performance/micro-adequacy.spec.ts \
  services/workflow-engine/src/routes.ts
```

> `services/{ticket-intelligence,analytics}/src/http/auth.ts` e
> `.../resilience/introspectGate.ts` entram como **deleção** — são os forks removidos.
> `git add` registra a remoção normalmente.

Mensagem sugerida:

```
fix(authz): enforcement real de capabilities em todos os satelites

- ticket-intelligence e analytics mantinham fork de auth.ts sem o campo
  `capabilities`: o gate tickets.manage existia e nunca restringiu nada.
  Forks removidos (522 linhas), servicos passam a usar satellite-kit.
- knowledge-intelligence: POST /documents nao tinha gate algum; qualquer
  membro publicava na base do tenant.
- boards.ts e gmuds.ts (mesmo dominio de tickets.manage) estavam sem gate.
- billing: AuthenticateViaCore descartava `capabilities` do introspect.
- core: permissions.manage fecha auto-escalacao em PermissionProfilePolicy;
  team.manage passa a valer tambem no revoke de membro.
- regra "papel E capability" centralizada em satellite-kit/authz.ts
  (eram 7 copias quase identicas em 4 servicos).
- suite de regressao TDD (falha com codigo+mensagem exatos -> caso valido).

Testes: kit 63, ticket-intelligence 33, knowledge-intelligence 42,
notification 38, customer-experience 23, workflow-engine 18, analytics 4,
+ 29 assercoes Playwright ao vivo.

Nao executado neste ambiente: Feature tests PHP (Core/Billing) — rodar no
Docker local antes do merge.
```

---

## Lote B — Rotas Laravel sem closure

Separado do A porque muda a superfície HTTP do Core e merece revisão própria.

```bash
git add \
  services/core-platform/app/Http/Controllers/Api/V1/MeController.php \
  services/core-platform/app/Http/Controllers/HealthController.php \
  services/core-platform/routes/api.php \
  services/core-platform/routes/web.php
```

> **Os dois controllers são arquivos NOVOS e as rotas já apontam para eles.**
> Commitar `routes/` sem os controllers derruba o Core no autoload.

```
refactor(core): extrai closures de rota para controllers

route:cache era impossivel: closure nao serializa, e 7 rotas usavam closure —
uma delas GET /v1/me, o endpoint mais chamado da plataforma (todo satelite faz
introspect nele a cada request).

Corrige de brinde: PATCH /v1/me duplicava o payload do GET mas sem o campo
`capabilities`; front que reidratasse estado pela resposta do PATCH perdia as
permissoes do usuario ate o proximo GET. Payload unificado em profilePayload().
```

---

## Lote C — Docker, build e tipos

```bash
git add \
  .dockerignore \
  .npmrc \
  packages/satellite-kit/package.json \
  packages/satellite-kit/src/createApp.ts \
  packages/satellite-kit/tsconfig.json \
  services/ai-gateway/Dockerfile \
  services/ai-gateway/package.json \
  services/analytics/Dockerfile \
  services/analytics/package.json \
  services/core-platform/.dockerignore \
  services/core-platform/Dockerfile.platform \
  services/core-platform/docker/php-fpm-www.conf \
  services/core-platform/docker/php-opcache.ini \
  services/core-platform/docker/platform-entrypoint.sh \
  services/customer-experience/Dockerfile \
  services/customer-experience/package.json \
  services/knowledge-intelligence/Dockerfile \
  services/knowledge-intelligence/package.json \
  services/notification/Dockerfile \
  services/notification/package.json \
  services/ticket-intelligence/Dockerfile \
  services/ticket-intelligence/package-lock.json \
  services/ticket-intelligence/package.json \
  services/workflow-engine/Dockerfile \
  services/workflow-engine/package.json \
  tools/pin-base-images.sh
```

**Faltam os `package-lock.json` regenerados dos outros 6 serviços.** Eles foram
atualizados (tsx promovido a dependency) mas podem não aparecer como modificados se o
conteúdo bater. Confira e adicione se estiverem sujos:

```bash
git status --porcelain 'services/*/package-lock.json'
```

```
perf(docker): .dockerignore na raiz, opcache no Core e multi-stage nos sateli

- .dockerignore na raiz: 7 dos 10 servicos buildam com `context: .` e nao havia
  nenhum. Iam 21.808 arquivos ao daemon por build; so 907 sao versionados.
  Custo duplo: transferencia e invalidacao de cache de layer.
- Core: opcache (o PHP recompilava o Laravel a cada request); composer install
  --no-dev com autoloader classmap-authoritative DENTRO da imagem (o vendor do
  host entrava pelo COPY .); caches nativos do Laravel no entrypoint.
- Sateli tes: multi-stage. Toolchain de build (python3/make/g++) fica no estagio
  descartado; tsx promovido a dependency para viabilizar --omit=dev.
  node_modules 99MB -> 31~50MB por servico. `npm ci` no lugar de `npm install`.
- .npmrc: ignore-scripts=true (supply chain). Allowlist medida: 1 pacote
  (better-sqlite3). Requer `npm run setup` — ver README.
- satellite-kit ganhou tsconfig (nao tinha): 30 erros de tipo -> 0.
  Corrige bug real: genReqId retornava undefined e requests sem header de
  correlacao saiam SEM reqId no log.

NAO VALIDADO com build Docker real (ambiente de auditoria sem daemon).
Rodar `docker compose -f compose.platform.yaml --env-file .env.platform build`
antes do merge.
```

---

## Lote D — Documentação

```bash
git add \
  .gitignore \
  README.md \
  docs/engineering/AUDITORIA_ESTADO_E_BACKLOG.md \
  docs/engineering/TECH_DEBT.md \
  Auditoria_NexusOne_Rodada6.docx \
  auditoria_nexusone_rodada6.json \
  COMMIT_PLAN.md
```

```
docs: backlog de auditoria, endurecimento do .gitignore e setup npm

.gitignore: so ai-gateway e notification tinham data/ ignorado — um `git add .`
levaria a base do workflow-engine/analytics/customer-experience, com regras de
automacao e contas de cliente dentro (LGPD). Adiciona chaves, dumps, *.sqlite,
tfstate, logs. Verificado: nenhum arquivo ja versionado passou a ser ignorado.
```

---

## Depois de commitar — ordem de verificação

```bash
# 1. nada ficou para tras
git status --porcelain

# 2. build real (o que NAO consegui validar)
docker compose -f compose.platform.yaml --env-file .env.platform build

# 3. Core sobe? (valida MeController + route:cache + opcache)
docker compose -f compose.platform.yaml --env-file .env.platform up -d core
docker compose logs core | grep -iE "route:cache|config:cache|AVISO"
curl -s localhost:8001/health

# 4. o que nao pude executar: Feature tests PHP
docker compose exec core php artisan test --filter=MembershipCapability
docker compose exec core php artisan test --filter=PermissionProfileCrud

# 5. satelites — o binario nativo compilou no multi-stage?
docker compose -f compose.platform.yaml --env-file .env.platform up -d
docker compose logs ticket-intelligence workflow-engine notification | grep -i "better_sqlite3\|exit 134"
```

## Decisão de produto pendente (não bloqueia o commit)

`STAFF_ROLES = owner | admin | agent` — `agent` **já estava** nos três papéis no código
commitado (verificado em `git show HEAD`), não foi ampliação desta auditoria. Mas agora a
regra vive num lugar só (`packages/satellite-kit/src/authz.ts`), então restringir para
`owner | admin` é editar uma linha. Vale decidir se agente de suporte deve gerir workflow e
base de conhecimento.

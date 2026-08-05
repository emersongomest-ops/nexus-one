# Nexus One — Estado da Auditoria e Backlog

> Documento vivo. Serve para **retomar o trabalho sem reconstruir contexto**: o que já foi
> feito e como foi provado, o que continua aberto e com que prioridade, e quais decisões já
> foram tomadas (para não serem rediscutidas do zero).
>
> Última atualização: 2026-08-05 · Rodadas 1–6 + passadas de correção, consistência e SRP.

---

## 0. Como retomar

### Limitações do ambiente de análise (importante)

> **Isto descreve o ambiente do AGENTE DE AUDITORIA, não a máquina do time.** No Laragon +
> Docker Compose local tudo abaixo está disponível. A consequência prática é só uma: nada
> marcado como `[LEITURA]` foi executado — precisa ser confirmado rodando aí.

| Recurso | Status | Consequência prática |
|---|---|---|
| Docker | indisponível | Não dá para subir a stack inteira nem validar Core+Billing juntos |
| PHP / Composer | indisponível | `core-platform` e `billing` são validados **só por leitura de código** |
| Node + Postgres client | disponível | Satélites Node rodam de verdade, com teste ao vivo |
| Rede até o Docker do dev | indisponível | Não dá para testar o app rodando na máquina do time |

**Regra dura aprendida:** o mount do projeto neste ambiente pode devolver conteúdo
**desatualizado** via terminal (`cat`, `wc`, `git diff`, `git show`, `tsc`). Isso já gerou
4 falsos positivos nesta auditoria, incluindo um quase-`git checkout` que teria destruído
trabalho não commitado. **Sempre confirmar com leitura direta do arquivo antes de declarar
algo quebrado ou executar ação destrutiva.**

### Infra de teste criada (usar, não recriar)

| Arquivo | O que faz |
|---|---|
| `packages/satellite-kit/tests/authzRegression.test.ts` | 18 testes de regressão das vulnerabilidades desta auditoria, formato TDD (falha com código+mensagem exatos → depois o caso válido). Roda contra Fastify real. |
| `packages/satellite-kit/tests/authz.test.ts` | 10 testes unitários do helper de autorização compartilhado |
| `services/web/e2e/security/vuln-suite.spec.ts` | Suíte de vulnerabilidades pré-existente (~30 testes, OWASP-like) |
| `services/web/e2e/performance/micro-adequacy.spec.ts` | Smoke de latência/observabilidade — **corrigido** nesta rodada |

Roteiros de carga/Big-O foram executados de forma exploratória (autocannon). **Ainda não estão
versionados** — ver `PERF-04` no backlog.

---

## 1. Concluído e verificado

Legenda de evidência:
**[AO VIVO]** serviço rodando + requisição HTTP real ·
**[TESTE]** suíte automatizada do projeto ·
**[LEITURA]** revisão de código linha a linha (sem execução possível)

### 1.1 Segurança — autorização

| ID | Correção | Evidência |
|---|---|---|
| SEC4-01 | Comparação de token interno em tempo constante (`timingSafeEqual`) | [LEITURA] — já feito pelo Cursor, verificado |
| SEC4-02 | Rota `/v1/internal/tickets/opened` registrada | [LEITURA] |
| R5-02 | `platform.super` enxerga todos os ambientes (`activeTenantsForUser`) | [LEITURA] |
| **R6-CRIT** | **`ticket-intelligence` mantinha fork próprio de `auth.ts` sem o campo `capabilities` — o gate `tickets.manage` existia, parecia correto no código, e nunca restringiu nada** | [AO VIVO] |
| B3 R5-01 | `billing.manage` — `AuthenticateViaCore` descartava `capabilities` do introspect | [LEITURA] |
| B3 R5-01 | `tickets.manage` em `tickets.ts` | [AO VIVO] |
| B3 R5-01 | `workflows.manage` em `workflow-engine` | [AO VIVO] |
| B3 R5-01 | `knowledge.manage` em `knowledge-intelligence` | [AO VIVO] |
| R6-KI | **`POST /knowledge/documents` não tinha gate nenhum** — qualquer membro publicava na base | [AO VIVO] |
| R6-TI | `boards.ts` (Kanban) e `gmuds.ts` sem checagem de capability | [AO VIVO] |
| R6-CORE | `PermissionsManage` em `PermissionProfilePolicy::manage()` — fecha auto-escalação | [LEITURA] + testes escritos |
| R6-CORE | `RevokeTenantMembershipAction` não tinha checagem de `team.manage` | [LEITURA] + testes escritos |

### 1.2 Arquitetura / SRP / Clean Code

- **Forks de auth eliminados**: `ticket-intelligence` e `analytics` duplicavam `auth.ts` +
  `introspectGate.ts` do `satellite-kit` (**522 linhas**, byte-a-byte idênticas exceto pelos
  campos que faltavam). Foi exatamente nesse buraco que a autorização por perfil morreu.
- **Regra de autorização centralizada** em `packages/satellite-kit/src/authz.ts`
  (`STAFF_ROLES`, `allowsCapability`, `requireCapability`, `requireRole`). Antes: 7 funções
  quase idênticas em 4 serviços, cada uma um lugar a mais para esquecer.
- **Gates viraram `preHandler`** na definição da rota (eram blocos `if/return` repetidos 10x
  em `boards.ts`, 4x em `gmuds.ts` e `workflow-engine`, 3x em CX).
- **Headers de segurança duplicados** removidos do `ticket-intelligence` (eram setados 2x por request).
- **Saldo: −718 / +355 linhas.**

### 1.3 Sigilo / `.gitignore`

- **Nenhum segredo versionado.** `.env` reais ignorados; `.npmrc` versionados contêm apenas
  `ignore-scripts=true` (config de segurança desejável, manter); logs e SQLite do Laravel
  cobertos por `.gitignore` aninhados.
- **Buraco corrigido:** só `ai-gateway` e `notification` tinham `data/` ignorado. Um
  `git add .` levaria a base do `workflow-engine`, `analytics` ou `customer-experience` —
  com regras de automação e contas de cliente dentro (LGPD).
- Adicionados: chaves/certificados, `*.sqlite`/`*.db`/dumps, `*.log`, `tfstate`/`.terraform`,
  `.envrc`, backups, `docker-compose.override`. Confirmado que **nenhum arquivo já versionado
  passou a ser ignorado**.

### 1.4 Cobertura de teste após as mudanças

`satellite-kit` 63 · `ticket-intelligence` 33 · `knowledge-intelligence` 42 ·
`notification` 38 · `customer-experience` 23 · `workflow-engine` 18 · `analytics` 4 ·
Playwright ao vivo 29 asserções. **Tudo verde.**

> Nota: 2 testes do `knowledge-intelligence` falharam durante a rodada e a falha estava
> **correta** — eles publicavam documento como `member` e só passavam porque o endpoint não
> tinha autorização. Foram corrigidos os testes (papel de staff), não afrouxado o código.

---

## 2. Backlog aberto

### P0 — Performance medida, com causa identificada

Medição real (volume 50 → 800 documentos, 16x):

| rota | p50 | throughput |
|---|---|---|
| `GET /documents` (com LIMIT) | 2ms → 4ms | estável |
| `GET /search` | 4ms → **31ms** | 2073 → **283 rps** |
| `POST /retrieve` | 6ms → **38ms** | 1234 → **215 rps** |

Classificação O(n) — mas a constante é grande: **com 800 documentos o throughput já caiu 7x**.
Extrapolando para 10k docs/tenant, `retrieve` vai a ~400ms p50.

| ID | Achado | Arquivo |
|---|---|---|
| **PERF-01** | **Não existe índice ANN** (`ivfflat`/`hnsw`) em `embedding_vec`. O `ORDER BY embedding_vec <=> ...` faz KNN **exato** = varredura completa. | `knowledge-intelligence/src/db/pgStore.ts` (DDL) |
| **PERF-02** | Caminho de fallback **sem `LIMIT`**: carrega *todos* os chunks do tenant para a memória do Node e pontua em JS. Como `KI_STRICT_STACK` não está setado no compose, **é este o caminho ativo hoje.** | `pgStore.ts` `retrieve()` |
| **PERF-03** | `publish()` faz `embed` + `INSERT` **sequenciais dentro de um `for`**. Com API de embedding real, doc de 20 chunks = 20 chamadas de rede em série. | `pgStore.ts` `publish()` |
| PERF-04 | Roteiros de carga/Big-O não versionados (foram exploratórios) | criar em `tools/` ou `e2e/performance/` |
| PERF-05 | Perfil `scale-10k` nunca passou de 2k VUs (dívida `D-LOAD-10K` pré-existente) | — |

### P0 — Docker / peso da stack (R7)

Medições reais deste repo:

| Achado | Medido | Status |
|---|---|---|
| **DOCKER-01** — sem `.dockerignore` na raiz; 7 dos 10 serviços buildam com `context: .` | **21.808+ arquivos** enviados ao daemon por build, contra **907** versionados. Custo duplo: transferência **e** invalidação de cache (qualquer arquivo do repo derrubava o layer de todos) | ✅ feito, validado por simulação (preserva os 25 caminhos que os builds copiam) |
| **DOCKER-02** — Core sem opcache | PHP recompilava o Laravel inteiro a cada request | ✅ `docker/php-opcache.ini` |
| **DOCKER-03** — `COPY .` levava `vendor/` do host (phpunit/faker/mockery), sem autoloader otimizado | — | ✅ `composer install --no-dev` + `--classmap-authoritative` dentro da imagem; `vendor` no `.dockerignore` |
| **DOCKER-04** — nenhum cache nativo do Laravel | `route:cache` era **impossível**: 7 rotas com closure, incluindo `GET /v1/me` — o endpoint mais chamado da plataforma (todo satélite faz introspect nele a cada request) | ✅ closures extraídas para `MeController`/`HealthController`; entrypoint roda config/route/view/event cache |
| **DOCKER-05** — satélites Node com toolchain e devDeps na imagem final | `node_modules` **99MB → 47MB**; mais python3+make+g++ (~250MB) que ficavam para sempre | ✅ ticket-intelligence multi-stage, validado ao vivo (10/10 testes) |
| **DOCKER-06** | Multi-stage nos 6 satélites restantes | ✅ feito. Todos tinham lock (usam `npm ci` agora, não `npm install`); `tsx` promovido a dependency nos 6; rebuild nativo explícito nos 4 com better-sqlite3. `node_modules` de produção: CX 31M, analytics/ai-gateway/workflow 45M, notification 46M, KI 50M. Os 5 que sobem sem infra externa foram **validados ao vivo**, e as 3 suítes Playwright seguem verdes (14/10/5) |
| **DOCKER-07** | Rodar `node dist/index.js` em vez de `npx tsx src/index.ts` | ⛔ **avaliado e adiado** — bloqueado por TYPE-01. Ganho medido: boot ~1,3s → est. ~0,3s e ~13MB/serviço (tsx 688K + esbuild 12M). Não paga o risco de mexer no pacote compartilhado enquanto o build não compila |
| **TYPE-01a** | ✅ **Kit type-checa limpo.** `packages/satellite-kit/tsconfig.json` criado (não existia) — só isso derrubou 30 erros para 8, porque os outros 22 eram artefato de compilar sem `lib`/`types` próprios. Os 8 restantes foram corrigidos em `createApp.ts`. **Kit: 0 erros, 63 testes verdes.** |
| **TYPE-01b** | ⬜ **Serviços ainda não type-checam (56 erros no ticket-intelligence).** Causa-raiz isolada: **existem 9 cópias de `fastify` no grafo** (uma por serviço + uma no kit). O `declare module 'fastify'` do kit augmenta a cópia DELE, não a do serviço — por isso `request.principal` "não existe" e o tipo do `preHandler` não casa. Testado: `peerDependencies` sozinho **não resolve** (o kit mantém node_modules próprio para os testes dele); remover o node_modules do kit **piora** (68). O conserto real é **npm workspaces** (root `package.json` com `workspaces: ["packages/*","services/*"]`), que hoisted deixa uma única cópia. Isso reestrutura a instalação e **exige refazer os Dockerfiles** (hoje instalam por serviço) — por isso não foi feito junto. |
| ~~TYPE-01~~ | **`tsc` não compila — e nunca compilou.** Baseline do commit anterior a esta auditoria: **41 erros de tipo**, sendo 30 dentro do próprio `satellite-kit` (`createApp` 12, `correlation` 8, `erasure`/`cors`/`auth` 3 cada, `logger` 1). O `npm run build` de ticket-intelligence/analytics está quebrado; `node dist/index.js` do `start` **não roda** (o dist emitido tenta resolver `.js` dentro do `src/` do kit, que só tem `.ts`). Causa raiz: o kit declara `exports: "./src/index.ts"` e não tem `tsconfig.json` — nunca foi compilável. Como o runtime usa `tsx`, que apaga tipo sem checar, os erros acumularam invisíveis e nada disso aparece em teste. | ⬜ **aberto — pré-requisito do DOCKER-07** |

> **Nota de honestidade sobre TYPE-01:** o refactor de SRP desta auditoria elevou a contagem
> de 41 para 64. Não por regressão de runtime (todas as suítes seguem verdes e os serviços
> sobem), mas porque o `src/http/auth.ts` local que apaguei continha um
> `declare module 'fastify'` que **mascarava** a resolução de tipos quebrada do kit. Retirado
> o remendo, o problema real ficou visível. Tentativa de contornar via `paths` no tsconfig
> piorou (76) — o conserto é dar `tsconfig.json` + build ao kit e corrigir os erros de
> `createApp.ts`, não ajustar resolução.

> Bug encontrado de brinde no DOCKER-04: `PATCH /v1/me` duplicava o payload do `GET` **sem
> o campo `capabilities`** — front que reidratasse estado pela resposta do PATCH perdia as
> permissões do usuário. Corrigido ao unificar em `MeController::profilePayload()`.

### Decisões com trade-off explícito (R7 — Docker/npm)

Estas mudanças **custam algo**. Registradas aqui para que o custo seja escolha, não surpresa.

| Mudança | O que se perde | Mitigação adotada |
|---|---|---|
| `ignore-scripts=true` no `.npmrc` da raiz | Módulo nativo não compila no `npm ci`. **Regressão real medida**: 29 testes falhavam com erro críptico de `better_sqlite3.node` | `npm run setup` nos 5 serviços afetados + seção no README. Allowlist medida: exatamente **1 pacote** (`esbuild` não precisa — resolve por optionalDependency) |
| `npm ci --omit=dev` na imagem | Sem `vitest`/`typescript` dentro do container: não dá mais `docker exec` + rodar teste | Testes rodam no host ou em estágio de build dedicado |
| `config:cache` do Laravel | `env()` fora de `config/` passa a devolver `null` **só em produção**. Hoje seguro (2 ocorrências, ambas em seeder/CLI), mas é armadilha futura | Verificado antes de ligar; regra a manter: `env()` só dentro de `config/` |
| `route:cache` | Closure em rota fica **proibida** para sempre | Closures extraídas para `MeController`/`HealthController`; zero closures em `routes/` |
| Cache de config | Trocar variável de ambiente exige restart do container, não basta re-ler | Aceito (imagem imutável já implica restart) |
| `.dockerignore` na raiz | Alçapão: `**/tests` excluído — build que rode teste dentro da imagem falha com "arquivo não existe" sem pista | Comentário no topo do arquivo listando o que os builds precisam |
| Digest pinado | Congela CVE da base; pinar sem refresh é **pior** que não pinar | `tools/pin-base-images.sh` (dry-run por padrão); ideal ligar Renovate/Dependabot |

**Alpine (avaliado, não adotado):** `node:24-alpine` (~145MB) contra `bookworm-slim` (~220MB)
daria ~75MB × 7 imagens. Mas usa **musl**: `better-sqlite3` perde o binário pré-compilado e
passa a compilar do zero em toda build, e o `.node` de musl não é intercambiável com o de
glibc (os dois estágios do multi-stage teriam que casar). Decisão: **medir antes** — a base
`sail-8.5/app` do Core carrega Node 22 inteiro num container que só serve PHP, e provavelmente
pesa mais que os 7 satélites somados. Comando para decidir:
`docker history sail-8.5/app --human --format "{{.Size}}\t{{.CreatedBy}}"`.

> Correção de atribuição: nenhum Dockerfile deste repo usou Alpine em momento algum
> (`git log -S alpine -- 'services/*/Dockerfile'` não retorna nada); todos já estavam em
> `node:24-bookworm-slim` no commit anterior a esta rodada.

### P1 — Pedido explícito, ainda não atendido

| ID | Item | Observação |
|---|---|---|
| QA-01 | **Seeds para teste real** | Não existem. Bloqueia validação ponta-a-ponta com dados representativos. |
| QA-02 | **Validação do sistema inteiro, todos os serviços juntos** | Precisa de Docker — **só o time consegue rodar**, não este ambiente. |
| QA-03 | **Bugs de UX/UI** | Explicitamente relevante: "vão vender a ideia de produto". Ver P2 abaixo. |
| ARCH-01 | `notification/index.ts` monta o Fastify como efeito colateral de módulo, sem `buildApp()` | É o **único satélite sem teste de HTTP** — há um arquivo placeholder documentando isso. Refactor médio. |
| MODEL-01 | **Contas (CRM) não tem capability nenhuma** no enum — só papel | Criar `accounts.manage` é **breaking**: nenhum perfil existente poderia listá-la, então todo tenant que já usa perfis perderia acesso na hora. **Decisão de produto.** Hoje usa `requireRole` com o gap documentado; virar capability depois é trocar uma palavra. |

### P2 — Produto / UX

> ⚠️ **LISTA POSSIVELMENTE DESATUALIZADA — confirmar no código antes de agir.**
> Esta lista foi escrita a partir das rodadas 3–6 de auditoria, feitas **por leitura** e a
> partir de screenshots. Em paralelo, o Cursor corrigiu parte destes itens direto no código.
> A revisão dele aponta como **já fechados**: 500 em Contas/Tickets (era serviço fora do ar
> no lab, não bug), catálogo + allowlist de alertas, edição de cargo/perfil em Membros
> (API+UI), spinner de loading (`.nx-loading`), reseed de ULIDs no billing e
> `platform.super` em todos os tenants.
>
> **Regra:** tratar cada item abaixo como *suspeita*, não como bug confirmado. Um agente que
> ler só este backlog vai reabrir bug que já não existe.

- Erros 500 em Contas e Tickets — causa não confirmada (precisa de Loki/logs ao vivo, `--profile obs`)
- Kanban não tem paridade com Jira/Trello; modelo do card sem responsável/prazo/prioridade/etiquetas
- Workflow: arquitetura de raias fixas impede grafo sequencial livre — não dá para passar do primeiro nó
- Alertas sem catálogo de template real
- Membros: UI sem edição de cargo/perfil (só criação e exclusão)
- Diagnóstico: só direcionamento, sem dashboard por serviço
- Base/Agente/IA com aparência de rascunho, não de produto
- Menu/navegação: dois menus quando na vertical, layout poluído
- Telas de loading inconsistentes
- `billing_plans` possivelmente precisa de reseed (ULID válido)
- Migração `user_activity_events` possivelmente não rodada no banco ao vivo

---

## 3. Decisões tomadas (não rediscutir sem motivo novo)

| Decisão | Razão |
|---|---|
| **`diagnostics.view` NÃO é enforced** | `TenantPolicy::viewDiagnostics()` nem recebe `Tenant` — `platform_diagnostics` é flag de plataforma no `User`, sem teto de papel por tenant para o perfil estreitar. Forçar seria no-op ou **ampliaria** acesso, quebrando o invariante "capability só restringe, nunca concede". Tornar real exige feature nova de delegação por tenant. |
| **Normalização de caixa no papel é intencional** | Core devolve o papel com `.toLowerCase()`; o modo dev faz igual. Remover quebraria tenant cujo papel venha `Owner`. Fixado como caso válido em teste. |
| **`accounts.manage` não foi criada** | Seria breaking para todo perfil existente (ver MODEL-01). |
| **`.npmrc` versionados permanecem** | Contêm `ignore-scripts=true`, que é proteção contra script malicioso em dependência — deve mesmo estar no repo. Risco a vigiar: nunca colocar `_authToken` ali. |
| **Modelo de enforcement: papel **E** capability** | Perfil ausente = comportamento legado (role-only, compatível). Perfil presente = precisa listar a capability. Perfil **nunca concede** o que o papel não permite. |

---

## 4. Rastreabilidade dos pedidos

| Pedido original | Status |
|---|---|
| Revisão de código, segurança, performance, conformidade | ✅ rodadas 1–6 entregues (docx + json no repo) |
| Aplicar as correções (Cursor estourou o limite) | ✅ segurança priorizada e aplicada |
| Permissões / multi-tenant / super transita entre ambientes | ✅ corrigido e testado |
| Isolamento de documento da IA por ambiente + publicação global do master | ✅ KI-02 verificado ao vivo |
| SRP, arquitetura, boas práticas, clean code | ✅ refactor entregue (−718/+355) |
| TDD (teste de falha com código e mensagem, depois o válido) | ✅ `authzRegression.test.ts`, 18 testes |
| Testes de vulnerabilidade | 🟡 parcial — 18 novos + ~30 pré-existentes; falta cruzar com a lista completa da conversa de vulnerabilidades |
| Big-O / latência | ✅ medido, causa isolada → vira PERF-01/02/03 |
| Teste de carga | 🟡 executado, **não versionado** (PERF-04) |
| `.gitignore` / sigilo | ✅ auditado e endurecido |
| Seeds para teste real | ❌ QA-01 |
| Validação do sistema inteiro | ❌ QA-02 — precisa de Docker (time) |
| Bugs de UX/UI | ❌ QA-03 / P2 |
| Kanban, Workflow, GMUD, Base, Agente, Alertas, Membros | ❌ P2 |

---

## 5. Próximo passo sugerido

1. **PERF-01/02/03** — as três têm causa isolada e correção pequena; é o maior ganho por esforço.
2. **QA-01 (seeds)** — destrava QA-02 e torna a medição de carga representativa.
3. **QA-03 (UX/UI)** — é o que "vende a ideia de produto".

`ARCH-01` e `MODEL-01` ficam para quando houver decisão de produto ou janela de refactor.

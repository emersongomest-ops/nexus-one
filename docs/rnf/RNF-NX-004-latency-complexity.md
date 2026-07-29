# RNF-NX-004 — Latência, complexidade e zero dívida técnica (Core)

**Stack:** Laravel 13 + PHP 8.5 (runtime atual: PHP 8.5.x no Sail).  
**Âmbito:** caminhos quentes HTTP do Core (`/api/v1/auth/*`, membership, analytics overview).

## Fontes (obrigatório citar em PR/commit)

| Tema | Doc |
|------|-----|
| Eager load / anti N+1 / `preventLazyLoading` | [Eloquent Relationships — Eager Loading](https://laravel.com/docs/13.x/eloquent-relationships) |
| Jobs fora do request / `deferred` · `background` | [Queues — Deferred Synchronous Dispatching](https://laravel.com/docs/13.x/queues) |
| Rate limiting nomeado | [Routing — Rate Limiting](https://laravel.com/docs/13.x/routing) |
| PHP 8.5 (pipe, etc.) | [PHP 8.5 New Features](https://www.php.net/manual/en/migration85.new-features.php) |
| Lazy objects (quando deferir custo) | [PHP Lazy Objects](https://www.php.net/manual/en/language.oop5.lazy-objects.php) |
| Laravel 13 ↔ PHP 8.3–8.5 | [Laravel 13 Releases](https://laravel.com/docs/13.x/releases) |

## Critérios de aprovação (gates)

### G1 — Complexidade (Big-O) declarada e respeitada

| Caminho | Bound | Proibido |
|---------|-------|----------|
| `IssueAuthTokenAction` | O(1) lookup user + O(M) memberships **com** `with('tenant:…')` | N+1; `User::all()`; loop com query |
| `TenantMembershipService::userHasActiveMembership` | O(1) via `exists()` + índices | carregar collection só para checar |
| `TenantPolicy::view` | O(1) membership check | varrer todos os tenants |
| Analytics overview (demo) | O(1) catalog por período | query por métrica em loop |

**Verificação:** docblock Big-O na Action + teste Feature cobrindo o caminho; review Graphify sem aresta de query em loop.

### G2 — Latência do request (I/O fora do caminho crítico)

1. Trabalho **não essencial à resposta** (audit log, mail, telemetria) **não** roda no driver `sync` no request de produção.
2. Preferência Laravel 13: Event Listener `ShouldQueue` com `$connection = deferred` (ou Redis) — ver [Events](https://laravel.com/docs/13.x/events) + [Queues](https://laravel.com/docs/13.x/queues).
3. Mail de reset: `ShouldQueue` (já) + worker real em non-testing.
4. **Proibido:** tabela/job custom de audit reinven­tando o Event system.
5. **Budget (Core local/Sail, p95):**  
   - `POST /auth/token` (credenciais inválidas): ≤ 300 ms excl. bcrypt cost de teste  
   - `POST /auth/token` (ok + ≤5 tenants): ≤ 500 ms p95 em SQLite/MySQL local  
   - `GET /analytics/overview`: ≤ 150 ms p95 (provider in-memory)

**Verificação:** `Event::assertDispatched(AuthTokenIssued::class)` + Listener `LogAuthTokenActivity::$connection` = `deferred` fora de testing.

### G3 — Anti N+1 estrutural

- `Model::preventLazyLoading(! app()->isProduction())` no `AppServiceProvider` ([docs](https://laravel.com/docs/13.x/eloquent-relationships)).
- Eager load com colunas explícitas (`with('tenant:id,name,slug,status')`) — já padrão.
- Nota L13: `Builder::hydrate` só copia `preventsLazyLoading` quando a collection tem **mais de 1** model (foco N+1). Paths com `get()`/`all()` cobertos; `first()` único não dispara o flag de instância.

**Verificação:** Feature com `get()` ≥2 models + acesso a relação não eager → `LazyLoadingViolationException` em `testing`.

### G4 — Zero dívida técnica na fatia

**Reprova se existir:**

| Sinal | Exemplo |
|-------|---------|
| Placeholder / stub em caminho de produção | Job que só `Log::info` marcado “Placeholder” |
| Comentário `TODO`/`FIXME` sem issue | — |
| RN em Controller | `Hash::check`, membership ifs |
| Feature Laravel anunciada sem wiring | Observer sem Event, Job sem dispatch real, Policy sem Gate |
| Doc mentindo Big-O | docblock O(1) com query N+1 |

**Aceita débito só com ADR** + data de expiração ≤ 14 dias.

### G5 — PHP 8.5 / Laravel 13 ergonômicos (sem moda inútil)

Usar quando reduz custo ou clareza; não obrigar pipe em todo arquivo.

| Recurso | Quando |
|---------|--------|
| `readonly` class / props | Events, Resources payload docs |
| Constructor property promotion | Actions, Listeners |
| Named arguments | Event::dispatch / Action::execute |
| Enums backed | ErrorCode, Membership* |
| JsonResource tipado | borda REST (`AuthTokenResource`) |
| Pipe `\|>` (8.5) | transforms curtas em Support (opcional) |
| Lazy objects | só se deferir I/O caro (não cosmética) |

**Verificação:** `composer.json` / Sail em PHP ^8.3 (alvo 8.5); `php -v` ≥ 8.3.

### G6 — Testes (TDD/BDD) + E2E

1. Cenário BDD em `docs/bdd/` cita RN/RNF.  
2. PHPUnit vermelho → verde.  
3. UI: Playwright verde antes de fechar fatia web.  
4. TRACEABILITY linha com commit.

## Checklist de PR (copiar)

```
[ ] G1 Big-O documentado + sem N+1
[ ] G2 I/O não crítico fora do request (deferred/queue) — sem Placeholder
[ ] G3 preventLazyLoading em local/testing
[ ] G4 sem TODO/stub no path tocado (ou ADR)
[ ] G5 PHP 8.5/L13 — tipos, enums, readonly onde couber
[ ] G6 BDD + PHPUnit + Playwright se UI + TRACEABILITY
[ ] Fontes: links Laravel 13 / php.net citados acima
```

## Fora de escopo deste RNF

- SLO de produção multi-região (fica em observability + APM).  
- Otimização prematura de microbenchmarks sem evidência Telescope.

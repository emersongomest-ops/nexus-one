# Acceptance — Core auth / SOLID (contra RNF-NX-004)

Gate único para fechar fatias de auth, membership e overview.  
Detalhe normativo: [`RNF-NX-004`](../rnf/RNF-NX-004-latency-complexity.md).

## Estado vs barra

| Gate | Status | Evidência |
|------|--------|-----------|
| G1 Big-O | PASS | `whereHas('tenant', status=active)` + eager columns; docblock O(M) |
| G2 Latência | PASS | `AuthTokenIssued` + `LogAuthTokenActivity` (`ShouldQueue`, `deferred` fora de testing) |
| G3 Anti N+1 | PASS | `Model::preventLazyLoading(!production)` + `RnfNx004LatencyGuardsTest` |
| G4 Dívida zero | PASS | Sem tabela/job audit custom; Events/Listeners Laravel; `AuthTokenResource` |
| G5 PHP 8.5 / L13 | PASS | Sail PHP 8.5.x; enums; named args; JsonResource tipado |
| G6 Testes | PASS | PHPUnit auth/solid + RNF guards |

## Comandos

```bash
docker exec core-platform-laravel.test-1 php -v
docker exec core-platform-laravel.test-1 php artisan test --filter='RnfNx004LatencyGuardsTest|DatabaseSeederTest|EncryptedNotesInternalTest|TenantPolicyTest|PasswordResetTest|SanctumAuthTest|CorrelationIdMiddlewareTest'
cd services/web && npm run test:e2e
```

## Referências

- https://laravel.com/docs/13.x/eloquent-relationships  
- https://laravel.com/docs/13.x/events  
- https://laravel.com/docs/13.x/queues  
- https://laravel.com/docs/13.x/eloquent-resources  
- https://www.php.net/manual/en/migration85.new-features.php  
- https://laravel.com/docs/13.x/releases  

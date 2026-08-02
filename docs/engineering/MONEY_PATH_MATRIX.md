# Money path matrix (ADR-NX-001 / ADR-NX-020)

Gate de auditoria: todo path money = **inteiro minor** + currency/decimals onde couber. Atualizar quando novo path money entrar.

| Path | Serviço | Campo | Persistência | Escrita (borda) | Teste |
|------|---------|-------|--------------|-----------------|-------|
| Plan price | billing | `price_minor` + `currency` | `unsignedBigInteger` | seed/factory int | `BillingApiTest` |
| Money VO | core + billing | `Money::$amount` | N/A (VO) | `of(int)` / `fromDecimalInput(string\|int)` | `MoneyTest` (ambos) |
| Account MRR | customer-experience | `mrr_minor` | SQLite int | Zod `.int()` | `accounts.test.ts` |
| KPI revenue | analytics | `revenue_minor`, `mrr_minor` | demo catalog int | catalog tipado | `overview.test.ts` |
| FX footer | web | `rate_minor` + `decimals` | const lab | int literals | `fxQuotes.test.ts` |

## Proibido no domínio

- `float` / `decimal` binary em amount
- `Money::fromDecimalInput(float)` — rejeita com `InvalidArgumentException`

## Permitido na apresentação

- `formatMoney` / `formatFxRate` dividindo minor para display

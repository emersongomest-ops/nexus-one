# DOM-BILL — Billing

Além de cobrança: consumo e monetização de plataforma.

| Área | Itens |
|------|-------|
| Comercial | Assinaturas, planos, cupons, créditos, reembolso |
| Uso | IA, tokens, armazenamento, cobrança por uso |
| Fiscal | Notas, tributação |

Money: ADR-NX-001 (inteiros).

## Regras seed

- RN-BILL-001: Todo valor monetário é inteiro + currency no domínio
- RN-BILL-002: Consumo de tokens amarra a `request_id` observável

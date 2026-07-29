# ADR-NX-007 — Transport ports: REST e SOAP

## Status

Aceito — 2026-07-29

## Contexto

O Core precisa servir clientes web/mobile com **REST/JSON** (flexível, Sanctum) e, quando o contrato B2B/legado exigir, **SOAP/WSDL**.  
Application e Domain não podem conhecer o transporte.

## Decisão

1. **Application/Domain neutros** — Actions (`IssueAuthTokenAction`, etc.) são a única porta de RN.
2. **Adapter REST** — `routes/api.php`, Controllers finos, `FormRequest`, `JsonResource`, Sanctum.
3. **Adapter SOAP** — namespace `App\Transport\Soap\` + rota dedicada; mesmo Action; tipagem forte na entrada do adapter.
4. **SOAP real** — só após WSDL/parceiro concreto (sem inventar contrato). Skeleton pode existir sem extensão `soap` (handler HTTP tipado); com `ext-soap`, `SoapServer` opcional.

## Consequências

- Proibido: RN em controller REST ou SOAP.
- Tipagem: enums/array shapes/Resources na borda; Actions com params tipados.
- RNF-NX-004 aplica-se a ambos os adapters (latência, Big-O).
- Testes: Feature REST + Feature SOAP skeleton chamando a mesma Action.

## Alternativas rejeitadas

- Duplicar lógica de auth no SOAP.
- Pacote SOAP de terceiros antes de necessidade de WSDL real.

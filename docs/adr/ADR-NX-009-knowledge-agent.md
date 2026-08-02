# ADR-NX-009 — Knowledge Intelligence é um agente (não CRUD)

## Status

Aceito — 2026-08-01

## Contexto

Tratar a Knowledge Base como CRUD de documentos induz UI e APIs erradas (list/edit/delete como produto). O domínio (DOM-KI) é um **agente de conhecimento**: publicar conteúdo governado → chunk → embed → indexar → **retrieve** com ranking e **citations** para o AI Gateway e outros consumidores. Neo4j, embeddings reais e hybrid search completo estavam adiados (`D-KI-01`); o mental model CRUD não pode continuar.

## Decisão

1. **KI = agente de retrieve.** API principal: `POST /api/v1/knowledge/retrieve` (query → chunks ranked + citations).  
2. **Publish ≠ CRUD.** `POST /api/v1/knowledge/documents` (e alias `.../publish`) = ingestão no pipeline (versionamento + chunking + indexação). Não é o produto “gerenciar tabela”.  
3. **GET `/search`** = compatibilidade lexical; consumidores novos usam `retrieve` / `context`.  
4. **Fronteiras:** DB próprio do KI; AIG e Web falam só por API/eventos (ADR-NX-008). Sem JOIN SQL cross-service.  
5. **Roadmap técnico:** chunking → embed stub → graph → context → UI → Neo4j opt-in → **embed provider opt-in** → PDF nativo.  
6. **Neo4j:** `NEO4J_URI` → Bolt; senão memory.  
7. **Embeddings:** `OPENROUTER_API_KEY` → OpenRouter `/embeddings` (allowlist https://openrouter.ai); senão/erro → stub 64-d fail-open.  
8. **RN-KI-001 / RN-KI-002** aplicam-se ao índice ativo e ao retrieve.

## Consequências

- UI = perguntar / citar / publicar no agente.  
- AIG e Web usam `POST /knowledge/context`.  
- Débito `D-KI-01` pago no lab (chave/URI no .env); `D-KI-02` parsers texto pagos; OCR residual.

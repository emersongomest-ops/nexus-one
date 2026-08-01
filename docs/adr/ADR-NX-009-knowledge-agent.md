# ADR-NX-009 — Knowledge Intelligence é um agente (não CRUD)

## Status

Aceito — 2026-08-01

## Contexto

Tratar a Knowledge Base como CRUD de documentos induz UI e APIs erradas (list/edit/delete como produto). O domínio (DOM-KI) é um **agente de conhecimento**: publicar conteúdo governado → chunk → embed → indexar → **retrieve** com ranking e **citations** para o AI Gateway e outros consumidores. Neo4j, embeddings reais e hybrid search completo estavam adiados (`D-KI-01`); o mental model CRUD não pode continuar.

## Decisão

1. **KI = agente de retrieve.** API principal: `POST /api/v1/knowledge/retrieve` (query → chunks ranked + citations).  
2. **Publish ≠ CRUD.** `POST /api/v1/knowledge/documents` (e alias `.../publish`) = ingestão no pipeline (versionamento + chunking + indexação). Não é o produto “gerenciar tabela”.  
3. **GET `/search`** = compatibilidade lexical; consumidores novos usam `retrieve`.  
4. **Fronteiras:** DB próprio do KI; AIG e Web falam só por API/eventos (ADR-NX-008). Sem JOIN SQL cross-service.  
5. **Roadmap técnico (ordem):** chunking+version+retrieve stub → **embeddings stub (lab)** → embeddings provider / hybrid real → Neo4j relationship graph → context builder/memory de consulta.  
6. **RN-KI-001 / RN-KI-002** aplicam-se ao índice ativo e ao retrieve (aprovado, não expirado, authz/classificação).

## Consequências

- UI deve evoluir para “perguntar / citar / explicar”, não formulário CRUD.  
- AIG chama `retrieve` (citations honestas).  
- Neo4j continua fora desta fatia; contrato de citation estável; mode `hybrid_embed_stub` no lab.  
- Débito `D-KI-01` mitigado (agente + embed stub + cosine); Neo4j / provider embedding ainda GAP.

# DOM-KI — Knowledge Intelligence (agente)

**Não é CRUD.** É um **agente de conhecimento** que indexa conteúdo governado e responde com **retrieve + ranking + citations** (ADR-NX-009).

## Capacidades (alvo)

| Capacidade | Papel |
|------------|--------|
| Metadata | Aprovação, validade, permissões, classificação, tags |
| Document versioning | Nova publicação = nova versão; índice aponta versões ativas |
| Chunking | Particiona corpo para retrieve (O(n) no texto) |
| Embeddings | Vetores por chunk (lab: stub **ou** OpenRouter `/embeddings` com chave) |
| Semantic / Hybrid search | Ranking lexical + semântico (+ grafo depois) |
| Neo4j / relationship graph | Relacionamentos conceito/chunk (lab: `MemoryRelationshipGraph`; prod: Neo4j) |
| Context builder | Monta `context_pack` citável para AIG (`POST /context`) |
| Memory | Memória de consulta / sessão (com AIG; ADR-NX-005) |
| Ranking + Citation | Score + `chunk_id`/`doc_id`/`version` obrigatórios na resposta |

## Publish pipeline

```
Publish → Version++ → Chunking → Embeddings → Index → Graph edges
→ Cache → Disponível no retrieve
```

Admin publica playbook em linguagem natural → nova versão → chunk/embed/grafo → IA usa na próxima consulta **sem deploy de código**.

## API (contrato agente)

| Método | Path | Função |
|--------|------|--------|
| `POST` | `/api/v1/knowledge/retrieve` | Ranked citations |
| `POST` | `/api/v1/knowledge/context` | Retrieve + `context_pack` (AIG) |
| `POST` | `/api/v1/knowledge/documents` ou `/publish` | Ingestão no pipeline (não CRUD de produto) |
| `GET` | `/api/v1/knowledge/search` | Compat lexical; preferir `retrieve` / `context` |

Consumidores (AIG, Web): só HTTP; nunca SQL no DB do KI.

## Regras

- **RN-KI-001:** Só conteúdo **aprovado e não expirado** no índice ativo / retrieve.  
- **RN-KI-002:** Retriever respeita permissões + classificação do chunk.  
- Citations vazias são honestas (sem inventar fonte).

## Lab vs roadmap

- **Agora:** stack **C** (ADR-NX-010): Neo4j + pgvector sob `KI_STRICT_STACK=1`; lab default ainda permite memory/stub.  
- **Aceite ops:** `KI_SMOKE=1 npm run test:smoke` (publish→restart→retrieve) — **verde** 2026-08-01; host PG lab `:5440`.  
- **Depois:** índice ANN ivfflat/hnsw opcional.  
- **OCR:** ADR-NX-026 — tesseract.js (por+eng) no web Knowledge (`D-KI-02` mitigado 2026-08-02).

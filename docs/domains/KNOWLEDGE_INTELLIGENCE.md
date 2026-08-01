# DOM-KI — Knowledge Intelligence (agente)

**Não é CRUD.** É um **agente de conhecimento** que indexa conteúdo governado e responde com **retrieve + ranking + citations** (ADR-NX-009).

## Capacidades (alvo)

| Capacidade | Papel |
|------------|--------|
| Metadata | Aprovação, validade, permissões, classificação, tags |
| Document versioning | Nova publicação = nova versão; índice aponta versões ativas |
| Chunking | Particiona corpo para retrieve (O(n) no texto) |
| Embeddings | Vetores por chunk (lab: stub; prod: provider) |
| Semantic / Hybrid search | Ranking lexical + semântico (+ grafo depois) |
| Neo4j / relationship graph | Relacionamentos entre conceitos/docs (roadmap) |
| Context builder | Monta contexto citável para AIG |
| Memory | Memória de consulta / sessão (com AIG; ADR-NX-005) |
| Ranking + Citation | Score + `chunk_id`/`doc_id`/`version` obrigatórios na resposta |

## Publish pipeline

```
Publish → Version++ → Chunking → Embeddings → Index
→ (depois) Neo4j edges → Cache → Disponível no retrieve
```

Admin publica playbook em linguagem natural → nova versão → chunk/embed → IA usa na próxima consulta **sem deploy de código**.

## API (contrato agente)

| Método | Path | Função |
|--------|------|--------|
| `POST` | `/api/v1/knowledge/retrieve` | **Principal** — query → `{ citations[], ranking }` |
| `POST` | `/api/v1/knowledge/documents` ou `/publish` | Ingestão no pipeline (não CRUD de produto) |
| `GET` | `/api/v1/knowledge/search` | Compat lexical; preferir `retrieve` |

Consumidores (AIG, Web): só HTTP; nunca SQL no DB do KI.

## Regras

- **RN-KI-001:** Só conteúdo **aprovado e não expirado** no índice ativo / retrieve.  
- **RN-KI-002:** Retriever respeita permissões + classificação do chunk.  
- Citations vazias são honestas (sem inventar fonte).

## Lab vs roadmap

- **Agora:** version + chunk + `embedTextStub` (64-d) no publish + hybrid retrieve `hybrid_embed_stub` (lexical + cosine; Jaccard se sem vetor).  
- **Depois:** embeddings de provider, Neo4j, context builder dedicado, UI agente.

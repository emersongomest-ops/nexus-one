# DOM-KI — Knowledge Intelligence

Artigo não é página estática. É ativo governado + pipeline de IA.

## Metadados do artigo

Versão, aprovação, validade, departamento, keywords, tags, relacionamentos, categorias, permissões, idioma, expiração, responsável, revisor, workflow, histórico completo.

## Publish pipeline

```
Publicar → Chunking → Embeddings → Versionamento
→ Indexação vetorial → Cache → Disponibilização IA
```

## Evolução sem deploy

Admin salva playbook/regra em linguagem natural → nova versão → chunk → embed → vetor atualizado → IA usa na próxima consulta **sem alterar código**.

## Regras seed

- RN-KI-001: Só conteúdo **aprovado e não expirado** entra no índice ativo
- RN-KI-002: Retriever respeita permissões + classificação de dados do chunk

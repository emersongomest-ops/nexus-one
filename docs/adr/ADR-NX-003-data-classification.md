# ADR-NX-003 — Classificação de dados

## Status

Aceito — 2026-07-28

## Contexto

CPF/RG restritos; email confidencial; nome interno; logo público — tratamento único é inseguro.

## Decisão

Níveis: Público | Interno | Confidencial | Restrito. Classificação influencia: criptografia, logs, auditoria, permissões, exportação, elegibilidade para IA/RAG.

## Consequências

Campos anotados; redaction em logs; retriever filtra por nível + ABAC; export exige policy.
